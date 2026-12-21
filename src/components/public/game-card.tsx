import Link from "next/link";
import { MapPin } from "lucide-react";
import { formatTime, mapsLink } from "@/lib/format";
import { gameScore, isPlaceholderSide, periodLabel, publicGroupName, shortDay, streamOnAir, type LiveScore, type PublicGame } from "@/lib/public-site";
import { youtubeId } from "@/lib/stream";
import { TeamMark } from "./team-mark";

/** "Turneul 2 · Grupa C" (mixed lists only; inside one championship the group is shown around the list). */
function stage(g: PublicGame, showCategory: boolean) {
  if (!showCategory || !g.group_name) return null;
  // leagues and playoffs of outside organisers have one internal group ("Clasament", "Meciuri"): not worth showing
  if (g.competition === "custom") return g.group_name.startsWith("Grupa") ? g.group_name : null;
  return [g.tournament_name, publicGroupName(g.group_name)].filter(Boolean).join(" · ");
}

function categoryHref(g: PublicGame) {
  if (g.competition === "custom" && g.organiser_slug && g.competition_slug) return `/c/${g.organiser_slug}/${g.competition_slug}`;
  if (g.competition === "international") return "/program?tip=international";
  return g.category_scope === "national" ? `/campionatul-national?cat=${g.category_code}` : `/campionat/${g.category_code}`;
}

/** One game: teams with the score (winner highlighted), or the time while it is still to be played. */
export function GameCard({
  g,
  showCategory = true,
  showDate = true,
  live,
}: {
  g: PublicGame;
  showCategory?: boolean;
  showDate?: boolean;
  live?: LiveScore;
}) {
  const playing = live?.status === "live"; // digital scoresheet: live score
  const onAir = streamOnAir(g); // video stream on now
  const liveNow = playing || onAir;
  const score = playing ? { home: live.home, away: live.away, forfeit: null } : gameScore(g);
  const homeWon = score ? score.home > score.away : false;
  const awayWon = score ? score.away > score.home : false;
  const national = g.category_scope === "national";
  const international = g.competition === "international";
  const custom = g.competition === "custom";

  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-2xl border bg-surface p-4 shadow-sm ${
        liveNow ? "border-court-orange" : "border-subtle"
      }`}
    >
      {/* Court Orange accent bar on live games */}
      {liveNow && <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-court-orange" />}
      <div className="flex items-start justify-between gap-2">
        <Link href={categoryHref(g)} className="min-w-0 text-xs text-slate-500 hover:text-slate-800">
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            {showCategory && (
              <span
                className={`inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                  international ? "bg-brand-900 text-white" : national ? "bg-slate-200 text-slate-800" : "bg-brand-100 text-brand-800"
                }`}
              >
                {international
                  ? `🌍 Internațional · ${g.category_code}`
                  : custom
                    ? g.competition_name
                    : national
                      ? g.category_name
                      : g.category_code}
              </span>
            )}
            {stage(g, showCategory) && <span className="truncate">{stage(g, showCategory)}</span>}
          </span>
          {g.label && <span className="mt-0.5 block truncate font-medium text-slate-600">{g.label}</span>}
        </Link>
        {playing ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-court-orange-strong px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
            <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            Live · {periodLabel(live.period)}
          </span>
        ) : onAir ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-court-orange-strong px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
            <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            Live acum
          </span>
        ) : score ? (
          <span
            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
              score.forfeit ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700"
            }`}
          >
            {score.forfeit ? "Neprezentare" : "Final"}
          </span>
        ) : g.is_done ? (
          <span className="shrink-0 text-[11px] font-semibold uppercase text-slate-500">Jucat</span>
        ) : (
          <span className="shrink-0 rounded-md bg-brand-900 px-2 py-0.5 font-display text-base font-bold text-white tabular-nums">
            {formatTime(g.starts_at!)}
          </span>
        )}
      </div>

      {/* no aria-label: screen readers read the teams and scores shown on the card */}
      <Link href={`/joc/${g.id}`} className="mt-3 block space-y-2">
        <TeamLine
          name={g.home_name}
          teamId={g.home_team_id}
          score={score?.home}
          won={homeWon}
          lost={!liveNow && awayWon}
          absent={score?.forfeit === "home"}
          placeholder={isPlaceholderSide(g, "home")}
        />
        <TeamLine
          name={g.away_name}
          teamId={g.away_team_id}
          score={score?.away}
          won={awayWon}
          lost={!liveNow && homeWon}
          absent={score?.forfeit === "away"}
          placeholder={isPlaceholderSide(g, "away")}
        />
      </Link>

      {(g.stream_url || playing) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {g.stream_url && <StreamLink g={g} onAir={liveNow} />}
          {playing && (
            <Link
              href={`/joc/${g.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-2.5 py-1 text-xs font-bold text-white"
            >
              <span aria-hidden>📊</span> Scor live și statistici
            </Link>
          )}
        </div>
      )}

      {(showDate || g.gym_name) && (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
        {showDate && (
          <span className="capitalize tabular-nums">
            {shortDay(g.starts_at!)}
            {g.is_done ? ` · ${formatTime(g.starts_at!)}` : ""}
          </span>
        )}
        {g.gym_name && (
          <a
            href={mapsLink({ name: g.gym_name, city: g.gym_city ?? "", address: g.gym_address, maps_url: g.gym_maps_url })}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-w-0 items-center gap-1 hover:text-slate-800"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">
              {g.gym_name}, {g.gym_city}
            </span>
          </a>
        )}
      </div>
      )}
    </article>
  );
}

/** "▶ Urmărește video live" / "Transmisiune video" / "Reluare": YouTube links open the game page (player inside), others the site. */
function StreamLink({ g, onAir }: { g: PublicGame; onAir: boolean }) {
  const embeddable = !!youtubeId(g.stream_url);
  const label = onAir ? "Urmărește video live" : g.is_done ? "Vezi reluarea" : "Transmisiune video";
  const className = `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
    onAir ? "bg-live-600 text-white" : "bg-live-600/10 text-live-700"
  }`;
  const body = (
    <>
      <span aria-hidden>▶</span> {label}
    </>
  );
  return embeddable ? (
    <Link href={`/joc/${g.id}#transmisiune`} data-umami-event="Transmisiune" className={className}>
      {body}
    </Link>
  ) : (
    <a href={g.stream_url!} target="_blank" rel="noreferrer" data-umami-event="Transmisiune" className={className}>
      {body} ↗
    </a>
  );
}

function TeamLine({
  name,
  teamId,
  score,
  won,
  lost,
  absent,
  placeholder,
}: {
  name: string | null;
  teamId: string | null;
  score?: number;
  won: boolean;
  lost: boolean;
  absent: boolean;
  placeholder: boolean;
}) {
  if (placeholder) {
    return (
      <div className="flex items-center gap-3">
        <span aria-hidden className="h-8 w-8 shrink-0 rounded-full border-2 border-dashed border-slate-300" />
        <span className="min-w-0 flex-1 truncate text-slate-500 italic">{name ?? "De stabilit"}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <TeamMark name={name ?? "?"} teamId={teamId} />
      <span className={`min-w-0 flex-1 truncate ${won ? "font-bold text-navy" : lost ? "text-slate-500" : "font-semibold text-navy"}`}>
        {name ?? "—"}
        {absent && <span className="ml-1 text-xs font-normal text-amber-700">(neprezentare)</span>}
      </span>
      {score != null && (
        <span className={`font-display text-2xl font-extrabold tabular-nums ${lost ? "text-slate-500" : "text-navy"}`}>{score}</span>
      )}
    </div>
  );
}

/** Games in a responsive grid, optionally under day headings. */
export function GameGrid({
  games,
  showCategory = true,
  byDay = false,
  empty,
  live = {},
}: {
  games: PublicGame[];
  showCategory?: boolean;
  byDay?: boolean;
  empty: string;
  /** live scores from the digital scoresheet, by game id */
  live?: Record<string, LiveScore>;
}) {
  if (!games.length) {
    return <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{empty}</p>;
  }
  if (!byDay) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {games.map((g) => (
          <GameCard key={g.id} g={g} showCategory={showCategory} live={live[g.id]} />
        ))}
      </div>
    );
  }
  const days = games.reduce<{ day: string; list: PublicGame[] }[]>((acc, g) => {
    const day = shortDay(g.starts_at!);
    const last = acc[acc.length - 1];
    if (last?.day === day) last.list.push(g);
    else acc.push({ day, list: [g] });
    return acc;
  }, []);
  return (
    <div className="space-y-5">
      {days.map(({ day, list }) => (
        <section key={day}>
          <h3 className="mb-2 font-display text-lg font-bold tracking-wide text-slate-700 uppercase">{day}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((g) => (
              <GameCard key={g.id} g={g} showCategory={showCategory} showDate={false} live={live[g.id]} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
