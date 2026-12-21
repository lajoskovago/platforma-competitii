import "server-only";
import { SIGNED_LIST_COMPETITIONS } from "@/components/today-games";
import { bucharestToISO, isoToBucharest } from "@/lib/format";
import { formatDay } from "@/lib/players";
import { gameInfo, sendPush } from "@/lib/push";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/** Coaches of the teams and managers of their clubs, per team. */
async function teamPeople(teamIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!teamIds.length) return out;
  const admin = createSupabaseAdmin();
  const [{ data: coaches }, { data: teams }] = await Promise.all([
    admin.from("team_coaches").select("team_id, user_id").in("team_id", teamIds),
    admin.from("teams").select("id, club_id").in("id", teamIds),
  ]);
  const clubIds = [...new Set((teams ?? []).map((t) => t.club_id))];
  const { data: managers } = clubIds.length
    ? await admin.from("club_managers").select("club_id, user_id").in("club_id", clubIds)
    : { data: [] };
  for (const t of teams ?? []) {
    const ids = new Set([
      ...(coaches ?? []).filter((c) => c.team_id === t.id).map((c) => c.user_id),
      ...(managers ?? []).filter((m) => m.club_id === t.club_id).map((m) => m.user_id),
    ]);
    out.set(t.id, [...ids]);
  }
  return out;
}

/** Remember a notice; false if it was already sent. */
async function once(key: string): Promise<boolean> {
  const { error } = await createSupabaseAdmin().from("coach_notices").insert({ key });
  return !error;
}

/**
 * "The list is not ready / not signed": the day before (kind "day", 18:00 job) and 1–3 hours before the
 * game (kind "soon", hourly job). Only games that use the digital scoresheet and have not started.
 */
export async function remindCoachLists(kind: "day" | "soon"): Promise<number> {
  const admin = createSupabaseAdmin();
  let from: string, to: string;
  if (kind === "day") {
    const today = isoToBucharest(new Date().toISOString()).date;
    const [y, m, d] = today.split("-").map(Number);
    const tomorrow = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
    from = bucharestToISO(tomorrow, "00:00");
    to = bucharestToISO(tomorrow, "23:59");
  } else {
    from = new Date(Date.now() + 60 * 60_000).toISOString();
    to = new Date(Date.now() + 3 * 60 * 60_000).toISOString();
  }
  const { data: games } = await admin
    .from("games")
    .select("id, starts_at, home_team_id, away_team_id")
    .gte("starts_at", from)
    .lte("starts_at", to)
    .in("competition", [...SIGNED_LIST_COMPETITIONS])
    .is("scoresheet_started_at", null);
  if (!games?.length) return 0;

  const teamIds = [...new Set(games.flatMap((g) => [g.home_team_id, g.away_team_id]).filter((t): t is string => !!t))];
  const people = await teamPeople(teamIds);
  const { data: rosters } = await admin
    .from("game_rosters")
    .select("game_id, team_id, is_starter")
    .in(
      "game_id",
      games.map((g) => g.id),
    );

  let sent = 0;
  for (const g of games) {
    const info = await gameInfo(g.id);
    if (!info) continue;
    for (const teamId of [g.home_team_id, g.away_team_id]) {
      if (!teamId) continue;
      const users = people.get(teamId) ?? [];
      if (!users.length) continue;
      const { data: signed } = await admin.rpc("roster_signed", { p_game_id: g.id, p_team_id: teamId });
      if (signed) continue;
      if (!(await once(`list:${kind}:${g.id}:${teamId}`))) continue;
      const rows = (rosters ?? []).filter((r) => r.game_id === g.id && r.team_id === teamId);
      const starters = rows.filter((r) => r.is_starter).length;
      const what = !rows.length
        ? "lista de jucători nu este făcută"
        : starters < 5
          ? "lipsesc cei 5 de start"
          : "lista nu este confirmată și semnată";
      const opponent = teamId === g.home_team_id ? info.away : info.home;
      const time = isoToBucharest(g.starts_at).time;
      await sendPush(users, {
        title: kind === "day" ? "Mâine aveți meci: lista nu e gata" : `Meci la ${time}: lista nu e gata`,
        body: `${kind === "day" ? `Ora ${time}, ` : ""}cu ${opponent}: ${what}.`,
        url: rows.length && starters === 5 ? `/meci/${g.id}/jucatori/${teamId}/confirma` : `/meci/${g.id}/jucatori/${teamId}`,
        tag: `list-${g.id}-${teamId}`,
      });
      sent++;
    }
  }
  return sent;
}

/** Medical clearances that expire in 14 days: one message per coach / club manager. */
export async function remindMedicalExpiring(): Promise<number> {
  const admin = createSupabaseAdmin();
  const today = isoToBucharest(new Date().toISOString()).date;
  const [y, m, d] = today.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d + 14)).toISOString().slice(0, 10);
  const { data: players } = await admin
    .from("players")
    .select("id, club_id, player_teams(team_id)")
    .eq("medical_valid_until", day);
  if (!players?.length) return 0;

  const teamIds = [...new Set(players.flatMap((p) => p.player_teams.map((t) => t.team_id)))];
  const people = await teamPeople(teamIds);
  const clubIds = [...new Set(players.map((p) => p.club_id))];
  const { data: managers } = await admin.from("club_managers").select("club_id, user_id").in("club_id", clubIds);
  const perUser = new Map<string, Set<string>>();
  for (const p of players) {
    const users = new Set([
      ...p.player_teams.flatMap((t) => people.get(t.team_id) ?? []),
      ...(managers ?? []).filter((x) => x.club_id === p.club_id).map((x) => x.user_id),
    ]);
    for (const u of users) perUser.set(u, (perUser.get(u) ?? new Set()).add(p.id));
  }
  let sent = 0;
  for (const [user, ids] of perUser) {
    if (!(await once(`medical:${day}:${user}`))) continue;
    const n = ids.size;
    await sendPush([user], {
      title: "Vize medicale care expiră",
      body: `${n} ${n === 1 ? "jucător are" : "jucători au"} viza medicală valabilă doar până la ${formatDay(day)}.`,
      url: "/jucatori?echipa=fara-viza",
      tag: `medical-${day}`,
    });
    sent++;
  }
  return sent;
}

/** After the game: the coaches and club managers of both teams can download the scoresheet. */
export async function notifySheetReady(gameId: string): Promise<void> {
  if (!(await once(`sheet:${gameId}`))) return;
  const admin = createSupabaseAdmin();
  const { data: g } = await admin.from("games").select("home_team_id, away_team_id").eq("id", gameId).maybeSingle();
  if (!g) return;
  const teams = [g.home_team_id, g.away_team_id].filter((t): t is string => !!t);
  const people = await teamPeople(teams);
  const users = [...new Set(teams.flatMap((t) => people.get(t) ?? []))];
  const info = await gameInfo(gameId);
  if (!users.length || !info) return;
  await sendPush(users, {
    title: "Foaia de joc este gata",
    body: `${info.home} – ${info.away}: foaia finală poate fi descărcată (PDF).`,
    url: `/meci/${gameId}`,
    tag: `sheet-${gameId}`,
  });
}
