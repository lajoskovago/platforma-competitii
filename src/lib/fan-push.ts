import "server-only";
import { formatDateTime, isoToBucharest } from "@/lib/format";
import { sendToDevices, type PushPayload } from "@/lib/push";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/**
 * Push notifications for fans following teams on the public site (table team_follows, no account).
 * Never throws: a notification must not break the action that triggered it.
 */

type FanGame = {
  id: string;
  starts_at: string;
  status: string;
  home_score: number | null;
  away_score: number | null;
  home_team_id: string | null;
  away_team_id: string | null;
  home: string;
  away: string;
  category: string;
  gym: string | null;
};

async function loadGames(ids: string[]): Promise<FanGame[]> {
  if (!ids.length) return [];
  const admin = createSupabaseAdmin();
  const { data } = await admin
    .from("games")
    .select(
      "id, starts_at, status, competition, home_score, away_score, home_team_id, away_team_id, home_external, away_external, home_label, away_label, category:categories(code), gym:gyms(name, city), home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name)",
    )
    .in("id", ids);
  return (data ?? [])
    .filter((g) => g.competition !== "friendly")
    .map((g) => ({
      id: g.id,
      starts_at: g.starts_at,
      status: g.status,
      home_score: g.home_score,
      away_score: g.away_score,
      home_team_id: g.home_team_id,
      away_team_id: g.away_team_id,
      home: g.home?.name ?? g.home_external ?? g.home_label ?? "?",
      away: g.away?.name ?? g.away_external ?? g.away_label ?? "?",
      category: g.category?.code ?? "",
      gym: g.gym ? `${g.gym.name}, ${g.gym.city}` : null,
    }));
}

type Follow = { endpoint: string; p256dh: string; auth: string; team_ids: string[] };

/** Devices following at least one of the teams. */
async function followersOf(teamIds: (string | null)[]): Promise<Follow[]> {
  const ids = [...new Set(teamIds.filter((t): t is string => !!t))];
  if (!ids.length) return [];
  const admin = createSupabaseAdmin();
  const { data } = await admin.from("team_follows").select("endpoint, p256dh, auth, team_ids").overlaps("team_ids", ids);
  return data ?? [];
}

async function deliver(devices: Follow[], payload: PushPayload) {
  if (!devices.length) return;
  const admin = createSupabaseAdmin();
  const { delivered, gone } = await sendToDevices(devices, payload);
  if (gone.length) await admin.from("team_follows").delete().in("endpoint", gone);
  if (delivered.length) await admin.from("team_follows").update({ last_used_at: new Date().toISOString() }).in("endpoint", delivered);
}

/** Records that this kind of message was sent for the game; false when it was already sent. */
async function firstTime(gameId: string, kind: "reminder" | "start" | "final") {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin.from("fan_notices").upsert({ game_id: gameId, kind }, { onConflict: "game_id,kind", ignoreDuplicates: true }).select("game_id");
  if (error) {
    console.error("[fans] fan_notices", error.message);
    return false;
  }
  return (data?.length ?? 0) > 0;
}

/** The digital sheet was opened: the game is about to start. */
export async function notifyFansStart(gameId: string) {
  try {
    const [g] = await loadGames([gameId]);
    if (!g || g.status !== "scheduled") return;
    const fans = await followersOf([g.home_team_id, g.away_team_id]);
    if (!fans.length || !(await firstTime(g.id, "start"))) return;
    await deliver(fans, {
      title: "🏀 Începe meciul",
      body: `${g.home} – ${g.away} · ${g.category}${g.gym ? ` · ${g.gym}` : ""}. Scorul live pe site.`,
      url: `/joc/${g.id}`,
      tag: `fan-${g.id}`,
    });
  } catch (e) {
    console.error("[fans] start", e);
  }
}

/** Final result (from the digital sheet or typed in by hand). Sent once per game. */
export async function notifyFansResult(gameId: string) {
  try {
    const [g] = await loadGames([gameId]);
    if (!g || g.status === "scheduled") return;
    const fans = await followersOf([g.home_team_id, g.away_team_id]);
    if (!fans.length || !(await firstTime(g.id, "final"))) return;
    const title =
      g.status === "played"
        ? `Final: ${g.home} ${g.home_score} – ${g.away_score} ${g.away}`
        : `Neprezentare: ${g.status === "forfeit_home" ? g.home : g.away}`;
    await deliver(fans, {
      title,
      body: g.status === "played" ? `${g.category} · vezi detaliile meciului` : `${g.home} – ${g.away} · ${g.category}`,
      url: `/joc/${g.id}`,
      tag: `fan-${g.id}`,
    });
  } catch (e) {
    console.error("[fans] result", e);
  }
}

/** Date, time or gym of games changed (sent every time it changes). */
export async function notifyFansChanged(gameIds: string[]) {
  try {
    for (const g of await loadGames(gameIds)) {
      if (g.status !== "scheduled" || new Date(g.starts_at).getTime() < Date.now()) continue;
      const fans = await followersOf([g.home_team_id, g.away_team_id]);
      await deliver(fans, {
        title: "📅 Program modificat",
        body: `${g.home} – ${g.away} · ${g.category} · ${formatDateTime(g.starts_at)}${g.gym ? ` · ${g.gym}` : ""}`,
        url: `/joc/${g.id}`,
        tag: `fan-change-${g.id}`,
      });
    }
  } catch (e) {
    console.error("[fans] change", e);
  }
}

/** Day-before reminder: one notification per device, listing tomorrow's games of its teams. */
export async function remindFans(gameIds: string[]) {
  let sent = 0;
  try {
    const games = (await loadGames(gameIds)).filter((g) => g.status === "scheduled");
    const fresh: FanGame[] = [];
    for (const g of games) if (await firstTime(g.id, "reminder")) fresh.push(g);
    if (!fresh.length) return 0;
    const fans = await followersOf(fresh.flatMap((g) => [g.home_team_id, g.away_team_id]));
    for (const f of fans) {
      const mine = fresh
        .filter((g) => f.team_ids.includes(g.home_team_id ?? "") || f.team_ids.includes(g.away_team_id ?? ""))
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      if (!mine.length) continue;
      const first = mine[0];
      const line = (g: FanGame) => `${isoToBucharest(g.starts_at).time} ${g.home} – ${g.away}`;
      await deliver([f], {
        title: mine.length === 1 ? "Mâine joacă echipa ta" : `Mâine: ${mine.length} meciuri ale echipelor tale`,
        body:
          mine.length === 1
            ? `${line(first)} · ${first.category}${first.gym ? ` · ${first.gym}` : ""}`
            : mine.map(line).join("\n"),
        url: mine.length === 1 ? `/joc/${first.id}` : "/urmaresc",
        tag: `fan-reminder-${first.id}`,
      });
      sent++;
    }
  } catch (e) {
    console.error("[fans] reminder", e);
  }
  return sent;
}

/**
 * A news article linked to teams was published: tell their followers, once per article.
 * `ids` empty = every published article still waiting (scheduled ones, from the hourly job).
 */
export async function notifyFansNews(ids: string[] = []) {
  let sent = 0;
  try {
    const admin = createSupabaseAdmin();
    let q = admin
      .from("news")
      .select("id, slug, title, summary, team_ids")
      .eq("published", true)
      .lte("published_at", new Date().toISOString())
      .is("notified_at", null)
      .not("team_ids", "eq", "{}");
    if (ids.length) q = q.in("id", ids);
    const { data } = await q;
    for (const n of data ?? []) {
      // claim it first, so two runs never send the same article twice
      const { data: claimed } = await admin
        .from("news")
        .update({ notified_at: new Date().toISOString() })
        .eq("id", n.id)
        .is("notified_at", null)
        .select("id");
      if (!claimed?.length) continue;
      const fans = await followersOf(n.team_ids);
      await deliver(fans, {
        title: `📰 ${n.title}`,
        body: n.summary ?? "O știre nouă despre echipa ta.",
        url: `/stiri/${n.slug}`,
        tag: `fan-news-${n.id}`,
      });
      sent += fans.length;
    }
  } catch (e) {
    console.error("[fans] news", e);
  }
  return sent;
}
