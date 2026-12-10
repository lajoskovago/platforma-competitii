import Link from "next/link";
import { MapPin } from "lucide-react";
import { formatTime, mapsLink } from "@/lib/format";
import { gameScore, shortDay, type PublicGame } from "@/lib/public-site";
import { TeamMark } from "./team-mark";

/**
 * Where a game belongs: "U12M · Turneul 1 · Grupa 2 · Meci 1" in mixed lists;
 * only the game's label inside one championship (the group is shown around the list).
 */
function context(g: PublicGame, showCategory: boolean) {
  const parts = [
    showCategory ? (g.category_scope === "national" ? `${g.category_name}` : g.category_code) : null,
    showCategory && g.group_name ? `${g.tournament_name} · ${g.group_name}` : null,
    g.label,
  ].filter(Boolean);
  return parts.join(" · ");
}

function categoryHref(g: PublicGame) {
  return g.category_scope === "national" ? `/campionatul-national?cat=${g.category_code}` : `/campionat/${g.category_code}`;
}

/** One game: teams with the score (winner highlighted), or the time while it is still to be played. */
export function GameCard({ g, showCategory = true, showDate = true }: { g: PublicGame; showCategory?: boolean; showDate?: boolean }) {
  const score = gameScore(g);
  const homeWon = score ? score.home > score.away : false;
  const awayWon = score ? score.away > score.home : false;
  const national = g.category_scope === "national";

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <Link href={categoryHref(g)} className="min-w-0 text-xs text-slate-500 hover:text-slate-800">
          {showCategory && (
            <span
              className={`mr-1.5 inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                national ? "bg-sky-100 text-sky-800" : "bg-orange-100 text-orange-800"
              }`}
            >
              {national ? "Național" : "Regional"}
            </span>
          )}
          {context(g, showCategory)}
        </Link>
        {score ? (
          <span
            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
              score.forfeit ? "bg-amber-100 text-amber-800" : "bg-slate-900 text-white"
            }`}
          >
            {score.forfeit ? "Neprezentare" : "Final"}
          </span>
        ) : g.is_done ? (
          <span className="shrink-0 text-[11px] font-semibold uppercase text-slate-400">Jucat</span>
        ) : (
          <span className="shrink-0 rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-700">
            {formatTime(g.starts_at!)}
          </span>
        )}
      </div>

      <div className="mt-3 space-y-2">
        <TeamLine name={g.home_name} score={score?.home} won={homeWon} lost={awayWon} absent={score?.forfeit === "home"} />
        <TeamLine name={g.away_name} score={score?.away} won={awayWon} lost={homeWon} absent={score?.forfeit === "away"} />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
        {showDate && (
          <span className="capitalize">
            {shortDay(g.starts_at!)} · {formatTime(g.starts_at!)}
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
    </article>
  );
}

function TeamLine({
  name,
  score,
  won,
  lost,
  absent,
}: {
  name: string | null;
  score?: number;
  won: boolean;
  lost: boolean;
  absent: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <TeamMark name={name ?? "?"} />
      <span className={`min-w-0 flex-1 truncate ${won ? "font-semibold text-slate-900" : lost ? "text-slate-500" : "font-medium text-slate-800"}`}>
        {name ?? "—"}
        {absent && <span className="ml-1 text-xs font-normal text-amber-700">(neprezentare)</span>}
      </span>
      {score != null && (
        <span className={`text-xl font-bold tabular-nums ${won ? "text-slate-900" : "text-slate-400"}`}>{score}</span>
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
}: {
  games: PublicGame[];
  showCategory?: boolean;
  byDay?: boolean;
  empty: string;
}) {
  if (!games.length) {
    return <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{empty}</p>;
  }
  if (!byDay) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {games.map((g) => (
          <GameCard key={g.id} g={g} showCategory={showCategory} />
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
          <h3 className="mb-2 text-sm font-semibold capitalize text-slate-700">{day}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((g) => (
              <GameCard key={g.id} g={g} showCategory={showCategory} showDate={false} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
