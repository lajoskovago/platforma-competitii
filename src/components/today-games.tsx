import Link from "next/link";
import { Badge } from "@/components/ui";
import type { CurrentUser } from "@/lib/auth";
import { bucharestToISO, formatTime, isoToBucharest } from "@/lib/format";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Games that use the digital scoresheet: there the coach confirms and signs the list before the game. */
export const SIGNED_LIST_COMPETITIONS = ["regional", "friendly"] as const;

/** Days shown: today and the next 6. */
const DAYS = 7;

/**
 * Coaches / club managers, right after logging in: this week's games of their teams (today first),
 * with the state of their list (players, starting five, signed) and one button to the next step.
 */
export async function TodayGames({ user }: { user: CurrentUser }) {
  const teamIds = [...user.teamIds];
  if (!teamIds.length) return null;
  const today = isoToBucharest(new Date().toISOString()).date;
  const [y, m, d] = today.split("-").map(Number);
  const dayAfter = (n: number) =>
    new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  const from = bucharestToISO(today, "00:00");
  const to = bucharestToISO(dayAfter(DAYS), "00:00");
  const dayLabel = (iso: string) => {
    const day = isoToBucharest(iso).date;
    if (day === today) return "Azi";
    if (day === dayAfter(1)) return "Mâine";
    return new Date(`${day}T12:00:00Z`).toLocaleDateString("ro-RO", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  };

  const supabase = await createSupabaseServer();
  const ids = teamIds.join(",");
  const { data: games } = await supabase
    .from("games")
    .select(
      "id, starts_at, competition, scoresheet_started_at, home_team_id, away_team_id, home_external, away_external, home_label, away_label, gym:gyms(name, city), home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name)",
    )
    .gte("starts_at", from)
    .lt("starts_at", to)
    .neq("competition", "international")
    .or(`home_team_id.in.(${ids}),away_team_id.in.(${ids})`)
    .order("starts_at");
  if (!games?.length) return null;

  const gameIds = games.map((g) => g.id);
  const [{ data: rosters }, { data: sigs }] = await Promise.all([
    supabase
      .from("game_rosters")
      .select("game_id, team_id, is_starter")
      .in("game_id", gameIds),
    supabase
      .from("game_roster_signatures")
      .select("game_id, team_id, fingerprint")
      .in("game_id", gameIds),
  ]);
  // a signature counts only while the list is unchanged: ask the database for the ones present
  const signed = new Set<string>();
  await Promise.all(
    (sigs ?? []).map(async (s) => {
      const { data } = await supabase.rpc("roster_signed", {
        p_game_id: s.game_id,
        p_team_id: s.team_id,
      });
      if (data) signed.add(`${s.game_id}:${s.team_id}`);
    }),
  );

  return (
    <section className="mb-5">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Meciurile săptămânii
      </h2>
      <div className="space-y-2">
        {games.map((g, i) => {
          const day = dayLabel(g.starts_at);
          const newDay = i === 0 || dayLabel(games[i - 1].starts_at) !== day;
          const home = g.home?.name ?? g.home_external ?? g.home_label ?? "?";
          const away = g.away?.name ?? g.away_external ?? g.away_label ?? "?";
          const mine = [g.home_team_id, g.away_team_id].filter(
            (t): t is string => !!t && user.teamIds.has(t),
          );
          const withSignature = (
            SIGNED_LIST_COMPETITIONS as readonly string[]
          ).includes(g.competition);
          return (
            <div key={g.id}>
              {newDay && (
                <p className="mb-1 mt-3 text-xs font-bold uppercase tracking-wide text-brand-900 first:mt-0">
                  {day}
                </p>
              )}
              <div
                className={`rounded-xl border bg-surface p-3 shadow-sm ${day === "Azi" ? "border-court-orange/60" : "border-subtle"}`}
              >
                <Link href={`/meci/${g.id}`} className="block">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-lg font-extrabold text-brand-900 tabular-nums">
                      {formatTime(g.starts_at)}
                    </span>
                    {g.gym && (
                      <span className="truncate text-xs text-slate-500">
                        {g.gym.name}, {g.gym.city}
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-brand-900">
                    {home} – {away}
                  </div>
                </Link>
                {mine.map((teamId) => {
                  const rows = (rosters ?? []).filter(
                    (r) => r.game_id === g.id && r.team_id === teamId,
                  );
                  const starters = rows.filter((r) => r.is_starter).length;
                  const isSigned = signed.has(`${g.id}:${teamId}`);
                  const started = !!g.scoresheet_started_at;
                  const name = teamId === g.home_team_id ? home : away;
                  let action: { href: string; label: string } | null;
                  if (started) action = null;
                  else if (isSigned)
                    action = {
                      href: `/meci/${g.id}/jucatori/${teamId}`,
                      label: "Vezi lista",
                    };
                  else if (withSignature && rows.length > 0 && starters === 5)
                    action = {
                      href: `/meci/${g.id}/jucatori/${teamId}/confirma`,
                      label: "Confirmă și semnează lista",
                    };
                  else
                    action = {
                      href: `/meci/${g.id}/jucatori/${teamId}`,
                      label: rows.length ? "Continuă lista" : "Alege jucătorii",
                    };
                  return (
                    <div
                      key={teamId}
                      className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-subtle pt-2"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm">
                        {mine.length > 1 && (
                          <span className="truncate font-medium">{name}:</span>
                        )}
                        <Badge tone={rows.length ? "green" : "amber"}>
                          {rows.length} / 12 jucători
                        </Badge>
                        <Badge tone={starters === 5 ? "green" : "amber"}>
                          start {starters}/5
                        </Badge>
                        {withSignature &&
                          (isSigned ? (
                            <Badge tone="green">✓ semnată</Badge>
                          ) : (
                            <Badge tone="amber">nesemnată</Badge>
                          ))}
                        {started && <Badge tone="blue">meciul a început</Badge>}
                      </div>
                      {action && (
                        <Link
                          href={action.href}
                          className="inline-flex min-h-10 items-center rounded-lg bg-court-orange-strong px-3 text-sm font-bold text-white hover:bg-court-orange-strong-hover"
                        >
                          {action.label}
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
