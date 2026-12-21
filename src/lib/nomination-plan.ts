import "server-only";
import { nominationKinds, regionUsesNominations, type CurrentUser, type Region } from "@/lib/auth";
import {
  GAME_BLOCK_MINUTES,
  REFEREE_POSITIONS,
  TABLE_POSITIONS,
  bucharestToISO,
  isoToBucharest,
  type OfficialPosition,
} from "@/lib/format";
import { addMinutes, hoursLabel, hoursOverlap } from "@/lib/hours";
import { getNominations, sideName } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const PLAN_MAX_DAYS = 31;

export type PlanFilters = { de: string; pana: string; oras: string; regiune: string; toate: boolean };

/** Default period: from today to next Sunday (a tournament weekend). */
export function cleanPlanFilters(sp: Record<string, string | undefined>, isMaster: boolean): PlanFilters {
  const today = isoToBucharest(new Date().toISOString()).date;
  const de = sp.de && DATE.test(sp.de) ? sp.de : today;
  const d = new Date(`${de}T12:00:00Z`);
  const sunday = new Date(d);
  sunday.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  let pana = sp.pana && DATE.test(sp.pana) && sp.pana >= de ? sp.pana : sunday.toISOString().slice(0, 10);
  const last = new Date(d);
  last.setUTCDate(d.getUTCDate() + PLAN_MAX_DAYS - 1);
  if (pana > last.toISOString().slice(0, 10)) pana = last.toISOString().slice(0, 10);
  return { de, pana, oras: sp.oras ?? "", regiune: isMaster ? (sp.regiune ?? "") : "", toate: sp.toate === "1" };
}

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

export type PlanCell = { userId: string; status: "pending" | "accepted" | "rejected"; name: string };
export type PlanGame = {
  id: string;
  date: string;
  time: string;
  label: string;
  home: string;
  away: string;
  region: string | null;
  /** positions this nominator may set on this game */
  referees: boolean;
  table: boolean;
  current: Partial<Record<OfficialPosition, PlanCell>>;
};
export type PlanBlock = { key: string; title: string; sub: string; games: PlanGame[] };
export type PlanPerson = { id: string; name: string; city: string; region: string | null; referee: boolean; table: boolean };

export async function getNominationPlan(user: CurrentUser, f: PlanFilters) {
  const supabase = await createSupabaseServer();
  const { data: games } = await supabase
    .from("games")
    .select(
      "id, starts_at, competition, label, region, home_label, away_label, home_external, away_external, gym_id, gym:gyms(name, city), category:categories(code, name), group:groups(name), home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name)",
    )
    .gte("starts_at", bucharestToISO(f.de, "00:00"))
    .lte("starts_at", bucharestToISO(f.pana, "23:59"))
    .order("starts_at");

  const ids = (games ?? []).map((g) => g.id);
  const { data: regionRows } = ids.length
    ? await supabase.rpc("games_officials_regions", { p_ids: ids })
    : { data: [] as { game_id: string; region: Region }[] };
  const regionOf = new Map((regionRows ?? []).map((r) => [r.game_id, r.region as Region | null]));
  const usesCache = new Map<string, boolean>();
  const uses = async (r: Region | null) => {
    const k = r ?? "";
    if (!usesCache.has(k)) usesCache.set(k, await regionUsesNominations(r));
    return usesCache.get(k)!;
  };

  // games this user may nominate for (rights per region / city, regions that use nominations)
  const mine: { g: NonNullable<typeof games>[number]; region: Region | null; referees: boolean; table: boolean }[] = [];
  for (const g of games ?? []) {
    const region = regionOf.get(g.id) ?? (g.region as Region | null);
    if (f.regiune && region !== f.regiune) continue;
    if (f.oras && norm(g.gym?.city) !== norm(f.oras)) continue;
    if (!(await uses(region))) continue;
    const k = nominationKinds(user, region, g.gym?.city);
    const referees = k.referees && g.competition !== "international";
    if (!referees && !k.table) continue;
    mine.push({ g, region, referees, table: k.table });
  }

  const mineIds = mine.map((m) => m.g.id);
  const [noms, { data: people }, { data: unavailable }, { data: dayGames }] = await Promise.all([
    getNominations(mineIds),
    supabase
      .from("profile_names")
      .select("id, full_name, region, is_referee, is_table_official, city")
      .or("is_referee.eq.true,is_table_official.eq.true")
      .order("full_name"),
    supabase
      .from("official_unavailability")
      .select("user_id, start_date, end_date, start_time, end_time, note")
      .lte("start_date", f.pana)
      .gte("end_date", f.de),
    // every game of those days (any region) with its nominations: to warn about clashes
    supabase
      .from("games")
      .select("id, starts_at, gym_id, gym:gyms(city), game_officials(user_id, status)")
      .gte("starts_at", bucharestToISO(f.de, "00:00"))
      .lte("starts_at", bucharestToISO(f.pana, "23:59")),
  ]);

  // warnings[gameId][userId]
  const warnings: Record<string, Record<string, string>> = {};
  for (const { g } of mine) {
    const { date, time } = isoToBucharest(g.starts_at);
    const end = addMinutes(time, GAME_BLOCK_MINUTES);
    const w: Record<string, string> = {};
    for (const u of unavailable ?? []) {
      if (u.start_date <= date && u.end_date >= date && hoursOverlap(u.start_time, u.end_time, time, end))
        w[u.user_id] = `indisponibil ${hoursLabel(u.start_time, u.end_time)}${u.note ? ` (${u.note})` : ""}`;
    }
    const start = new Date(g.starts_at).getTime();
    for (const og of dayGames ?? []) {
      if (og.id === g.id || isoToBucharest(og.starts_at).date !== date) continue;
      const sameGym = !!g.gym_id && og.gym_id === g.gym_id;
      const otherCity = !!g.gym?.city && !!og.gym?.city && norm(og.gym.city) !== norm(g.gym.city);
      const close = Math.abs(new Date(og.starts_at).getTime() - start) / 60000 < GAME_BLOCK_MINUTES;
      if (sameGym && !close) continue;
      for (const o of og.game_officials) {
        if (o.status === "rejected" || w[o.user_id]) continue;
        const at = isoToBucharest(og.starts_at).time;
        if (sameGym && close) w[o.user_id] = `meci la ${at} în aceeași sală`;
        else if (otherCity) w[o.user_id] = `meci în ${og.gym?.city} la ${at}`;
        else if (close) w[o.user_id] = `alt meci la ${at}, altă sală`;
      }
    }
    warnings[g.id] = w;
  }

  // blocks: one per venue and category (a tournament), like the nominations spreadsheets
  const blocks = new Map<string, PlanBlock>();
  for (const { g, region, referees, table } of mine) {
    const { date, time } = isoToBucharest(g.starts_at);
    const what =
      g.category?.name ?? (g.competition === "international" ? "Internațional" : g.competition === "friendly" ? "Amical" : "Meciuri");
    const key = `${g.gym_id ?? "-"}|${g.category?.code ?? g.competition}`;
    const block = blocks.get(key) ?? {
      key,
      title: what,
      sub: g.gym ? `${g.gym.name}, ${g.gym.city}` : "Sală nestabilită",
      games: [],
    };
    const current: PlanGame["current"] = {};
    for (const n of noms.filter((n) => n.game_id === g.id)) {
      current[n.position as OfficialPosition] = { userId: n.user_id, status: n.status, name: n.name };
    }
    block.games.push({
      id: g.id,
      date,
      time,
      label: [g.group?.name, g.label].filter(Boolean).join(" · "),
      home: sideName(g, "home", g.home),
      away: sideName(g, "away", g.away),
      region,
      referees,
      table,
      current,
    });
    blocks.set(key, block);
  }

  const anyReferees = mine.some((m) => m.referees);
  const anyTable = mine.some((m) => m.table);
  const used = (p: OfficialPosition) => noms.some((n) => n.position === p);
  const positions: OfficialPosition[] = [
    ...(anyReferees ? REFEREE_POSITIONS.filter((p) => p !== "referee_3" || f.toate || used(p)) : []),
    ...(anyTable ? TABLE_POSITIONS.filter((p) => f.toate || !p.startsWith("statistician") || used(p)) : []),
  ];

  const plannedPeople: PlanPerson[] = (people ?? []).map((p) => ({
    id: p.id!,
    name: p.full_name ?? "",
    city: p.city ?? "",
    region: p.region,
    referee: !!p.is_referee,
    table: !!p.is_table_official,
  }));
  const cities = [...new Set((games ?? []).map((g) => g.gym?.city?.trim()).filter(Boolean) as string[])].sort((a, b) =>
    a.localeCompare(b, "ro"),
  );

  return { blocks: [...blocks.values()], positions, people: plannedPeople, warnings, cities };
}
