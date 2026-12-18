import "server-only";
import { cache } from "react";
import type { CurrentUser } from "@/lib/auth";
import { POSITION_LABEL, REFEREE_POSITIONS, formatDateTime, type OfficialPosition } from "@/lib/format";
import { sendPush } from "@/lib/push";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

type Region = Database["public"]["Enums"]["region"];

/**
 * Who follows which nominations (organiser roles):
 *   referee positions -> "nominations_referees" in the game's region
 *   table positions   -> "nominations_table" in the game's region, limited to
 *                        the role's city when it has one
 */
export const cityKey = (c: string | null | undefined) =>
  (c ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[-\s]+/g, " ")
    .toLowerCase()
    .trim();

const isReferee = (p: string) => (REFEREE_POSITIONS as readonly string[]).includes(p);

/** One nominations role: where and what it follows. */
type Scope = { organiser: string; role: string; city: string | null };
function covers(scopes: Scope[], gameRegion: Region | null, gameCity: string | null | undefined, kind: "referee" | "table") {
  if (!gameRegion) return false;
  return scopes.some(
    (s) =>
      s.organiser === gameRegion &&
      s.role === (kind === "referee" ? "nominations_referees" : "nominations_table") &&
      (!s.city || cityKey(s.city) === cityKey(gameCity)),
  );
}

async function regionsOf(gameIds: string[]) {
  if (!gameIds.length) return new Map<string, Region | null>();
  const { data } = await createSupabaseAdmin().rpc("games_officials_regions", { p_ids: gameIds });
  return new Map((data ?? []).map((r) => [r.game_id, r.region] as const));
}

async function regionsWithNominations() {
  const { data } = await createSupabaseAdmin().from("region_settings").select("region, nominations");
  const off = new Set((data ?? []).filter((r) => !r.nominations).map((r) => r.region));
  return (r: Region | null) => !!r && !off.has(r);
}

const teamName = (g: GameRow, side: "home" | "away") =>
  (side === "home" ? g.home?.name ?? g.home_external ?? g.home_label : g.away?.name ?? g.away_external ?? g.away_label) ?? "?";

const GAME_SELECT =
  "id, starts_at, competition, status, home_external, away_external, home_label, away_label, home_team_id, away_team_id, home_score, gym:gyms(name, city), category:categories(code), home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name), game_officials(id, position, status, user_id, reason, responded_at)";
type GameRow = {
  id: string;
  starts_at: string;
  competition: string;
  status: string;
  home_external: string | null;
  away_external: string | null;
  home_label: string | null;
  away_label: string | null;
  home_team_id: string | null;
  away_team_id: string | null;
  home_score: number | null;
  gym: { name: string; city: string } | null;
  category: { code: string } | null;
  home: { name: string } | null;
  away: { name: string } | null;
  game_officials: { id: string; position: string; status: string; user_id: string; reason: string | null; responded_at: string | null }[];
};

const gameLine = (g: GameRow) =>
  `${g.category?.code ? `${g.category.code} · ` : ""}${teamName(g, "home")} – ${teamName(g, "away")} · ${formatDateTime(g.starts_at)}${
    g.gym?.city ? ` · ${g.gym.city}` : ""
  }`;

// ---------------------------------------------------------------------------
// Instant alert when someone refuses
// ---------------------------------------------------------------------------
export async function alertRefusal(nominationId: string) {
  try {
    const admin = createSupabaseAdmin();
    const { data: n } = await admin
      .from("game_officials")
      .select("game_id, position, status, reason, user_id, person:profiles!game_officials_user_id_fkey(full_name)")
      .eq("id", nominationId)
      .maybeSingle();
    if (!n || n.status !== "rejected") return;
    const { data: g } = await admin.from("games").select(GAME_SELECT).eq("id", n.game_id).maybeSingle();
    if (!g) return;
    const game = g as unknown as GameRow;
    const region = (await regionsOf([game.id])).get(game.id) ?? null;
    const { data: roles } = await admin
      .from("organiser_roles")
      .select("user_id, organiser, role, city")
      .in("role", ["nominations_referees", "nominations_table"]);
    const kind = isReferee(n.position) ? "referee" : "table";
    const to = [...new Set((roles ?? []).filter((r) => covers([r], region, game.gym?.city, kind)).map((r) => r.user_id))];
    if (!to.length) return;
    await sendPush(to, {
      title: `❌ Nominalizare refuzată · ${POSITION_LABEL[n.position as OfficialPosition]}`,
      body: `${n.person?.full_name ?? "Un oficial"} · ${gameLine(game)}${n.reason ? ` · Motiv: ${n.reason}` : ""}`,
      url: `/meci/${game.id}#nominalizari`,
      tag: `refusal-${nominationId}`,
    });
  } catch (e) {
    console.error("[nomination-alerts] refusal", e);
  }
}

// ---------------------------------------------------------------------------
// "De rezolvat" for a nominator
// ---------------------------------------------------------------------------
export type TodoItem = {
  gameId: string;
  kind: "refused" | "unanswered" | "missing";
  title: string;
  detail: string;
  startsAt: string;
  /** for grouping by game: "U14M · Home – Away", "sâm. 12.12 · 10:00 · Oradea" */
  game: string;
  when: string;
  /** short label of the problem, e.g. "Scorer · Ion Pop" or "Fără arbitri" */
  chip: string;
  reason?: string;
};

const HOUR = 3600_000;

export const getNominationTodo = cache(async (user: CurrentUser): Promise<TodoItem[]> => {
  const me: Scope[] = user.orgRoles.filter((r) => r.role === "nominations_referees" || r.role === "nominations_table");
  if (!me.length) return [];
  const admin = createSupabaseAdmin();
  const now = Date.now();
  const { data } = await admin
    .from("games")
    .select(GAME_SELECT)
    .gte("starts_at", new Date(now).toISOString())
    .lte("starts_at", new Date(now + 30 * 24 * HOUR).toISOString())
    .neq("competition", "friendly")
    .order("starts_at");
  const games = (data ?? []) as unknown as GameRow[];
  const [regions, usesNominations] = await Promise.all([regionsOf(games.map((g) => g.id)), regionsWithNominations()]);
  const { data: names } = await admin
    .from("profile_names")
    .select("id, full_name")
    .in("id", [...new Set(games.flatMap((g) => g.game_officials.map((o) => o.user_id)))]);
  const nameOf = (id: string) => (names ?? []).find((p) => p.id === id)?.full_name ?? "?";

  const items: TodoItem[] = [];
  for (const g of games) {
    const region = regions.get(g.id) ?? null;
    if (!usesNominations(region) || g.status !== "scheduled") continue;
    const line = gameLine(g);
    const game = `${g.category?.code ? `${g.category.code} · ` : ""}${teamName(g, "home")} – ${teamName(g, "away")}`;
    const when = `${formatDateTime(g.starts_at)}${g.gym?.city ? ` · ${g.gym.city}` : ""}`;
    const base = { gameId: g.id, startsAt: g.starts_at, game, when };
    const soon = new Date(g.starts_at).getTime() - now <= 48 * HOUR;
    const within7 = new Date(g.starts_at).getTime() - now <= 7 * 24 * HOUR;
    for (const o of g.game_officials) {
      const kind = isReferee(o.position) ? "referee" : "table";
      if (!covers(me, region, g.gym?.city, kind)) continue;
      const pos = POSITION_LABEL[o.position as OfficialPosition];
      if (o.status === "rejected")
        items.push({ ...base, kind: "refused", title: `${nameOf(o.user_id)} a refuzat · ${pos}`, detail: `${line}${o.reason ? ` · Motiv: ${o.reason}` : ""}`, chip: `${pos} · ${nameOf(o.user_id)}`, reason: o.reason ?? undefined });
      else if (o.status === "pending" && soon)
        items.push({ ...base, kind: "unanswered", title: `${nameOf(o.user_id)} nu a răspuns · ${pos}`, detail: line, chip: `${pos} · ${nameOf(o.user_id)}` });
    }
    const bothKnown = (g.home_team_id || g.home_external) && (g.away_team_id || g.away_external);
    if (!within7 || !bothKnown) continue;
    // refused positions are already listed above; "missing" = nobody nominated at all
    const intl = g.competition === "international"; // FIBA appoints the referees
    if (!intl && covers(me, region, g.gym?.city, "referee") && !g.game_officials.some((o) => isReferee(o.position)))
      items.push({ ...base, kind: "missing", title: "Fără arbitri nominalizați", detail: line, chip: "Fără arbitri" });
    if (covers(me, region, g.gym?.city, "table") && !g.game_officials.some((o) => !isReferee(o.position)))
      items.push({ ...base, kind: "missing", title: "Fără oficiali de masă nominalizați", detail: line, chip: "Fără oficiali de masă" });
  }
  const order = { refused: 0, unanswered: 1, missing: 2 } as const;
  return items.sort((a, b) => order[a.kind] - order[b.kind] || a.startsAt.localeCompare(b.startsAt));
});

// ---------------------------------------------------------------------------
// Hourly reminders for officials
// ---------------------------------------------------------------------------
async function once(gameId: string, userId: string, kind: "answer" | "result") {
  const { data } = await createSupabaseAdmin()
    .from("official_notices")
    .upsert({ game_id: gameId, user_id: userId, kind }, { onConflict: "game_id,user_id,kind", ignoreDuplicates: true })
    .select("game_id");
  return (data ?? []).length > 0; // true = first time
}

/** Nominations still unanswered 48 hours (or less) before the game. */
export async function remindUnanswered() {
  const admin = createSupabaseAdmin();
  const now = Date.now();
  const { data } = await admin
    .from("games")
    .select(GAME_SELECT)
    .gt("starts_at", new Date(now).toISOString())
    .lte("starts_at", new Date(now + 48 * HOUR).toISOString());
  let sent = 0;
  for (const g of (data ?? []) as unknown as GameRow[]) {
    if (g.status !== "scheduled") continue;
    for (const o of g.game_officials.filter((x) => x.status === "pending")) {
      if (!(await once(g.id, o.user_id, "answer"))) continue;
      await sendPush([o.user_id], {
        title: "Răspundeți la nominalizare",
        body: `${POSITION_LABEL[o.position as OfficialPosition]} · ${gameLine(g)}. Confirmați sau refuzați în aplicație.`,
        url: `/meci/${g.id}`,
        tag: `answer-${g.id}`,
      });
      sent++;
    }
  }
  return sent;
}

/** Games started 4+ hours ago (about 2 hours after the end) that still have no result. */
export async function remindMissingResults() {
  const admin = createSupabaseAdmin();
  const now = Date.now();
  const { data } = await admin
    .from("games")
    .select(GAME_SELECT)
    .eq("status", "scheduled")
    .lte("starts_at", new Date(now - 4 * HOUR).toISOString())
    .gte("starts_at", new Date(now - 3 * 24 * HOUR).toISOString())
    .neq("competition", "friendly");
  let sent = 0;
  for (const g of (data ?? []) as unknown as GameRow[]) {
    for (const o of g.game_officials.filter((x) => x.status === "accepted")) {
      if (!(await once(g.id, o.user_id, "result"))) continue;
      await sendPush([o.user_id], {
        title: "Rezultatul lipsește",
        body: `${teamName(g, "home")} – ${teamName(g, "away")} (${formatDateTime(g.starts_at)}) nu are încă rezultatul. Introduceți-l din pagina meciului.`,
        url: `/meci/${g.id}`,
        tag: `result-${g.id}`,
      });
      sent++;
    }
  }
  return sent;
}
