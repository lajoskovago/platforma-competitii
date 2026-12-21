import type { Metadata } from "next";
import Link from "next/link";
import { CourtLines } from "@/components/court-lines";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { AutoRefresh } from "@/components/public/auto-refresh";
import { GamesTeaser } from "@/components/public/games-teaser";
import { TeamMark } from "@/components/public/team-mark";
import { formatTime, mapsLink } from "@/lib/format";
import {
  gameScore,
  longDay,
  periodLabel,
  publicGroupName,
  streamOnAir,
  type PublicGame,
} from "@/lib/public-site";
import { streamSite, youtubeEmbedUrl } from "@/lib/stream";
import { createSupabasePublic, LIVE_TTL } from "@/lib/supabase/public";
import { siteOrigin } from "@/lib/site-url";

type Live = {
  status: "live" | "ended";
  period: number;
  home: number;
  away: number;
  home_fouls: number;
  away_fouls: number;
  quarters: { period: number; home: number; away: number }[];
  feed: {
    period: number;
    side: "home" | "away";
    kind: "score" | "timeout";
    points: number | null;
    at: string;
    nr: string | null;
    name: string | null;
  }[];
  players?: BoxPlayer[];
};

type BoxPlayer = {
  side: "home" | "away";
  nr: string | null;
  name: string | null;
  captain: boolean;
  starter: boolean;
  played: boolean;
  points: number;
  p1: number;
  p2: number;
  p3: number;
  fouls: number;
};

async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  // the game page is polled every few seconds while playing: keep its reads short-lived
  const supabase = createSupabasePublic({ revalidate: LIVE_TTL });
  const [{ data: g }, { data: live }] = await Promise.all([
    supabase.from("public_games").select("*").eq("id", id).maybeSingle(),
    supabase.rpc("public_game_live", { p_game_id: id }),
  ]);
  if (!g) return null;
  return { g: g as PublicGame, live: (live as Live | null) ?? null };
}

export async function generateMetadata({
  params,
}: PageProps<"/joc/[id]">): Promise<Metadata> {
  const data = await load((await params).id);
  if (!data) return { title: `Meci` };
  const { g, live } = data;
  const home = g.home_name ?? g.home_label ?? "—";
  const away = g.away_name ?? g.away_label ?? "—";
  const final = gameScore(g);
  const playing = live?.status === "live";
  const title = final
    ? `${home} ${final.home} – ${final.away} ${away}`
    : playing
      ? `LIVE: ${home} ${live!.home} – ${live!.away} ${away}`
      : `${home} – ${away}`;
  const when = `${longDay(g.starts_at)}, ${formatTime(g.starts_at)}`;
  const description = [
    [g.category_code, g.tournament_name, publicGroupName(g.group_name)]
      .filter(Boolean)
      .join(" · "),
    final ? `Final · ${when}` : playing ? "Scor live" : when,
    [g.gym_name, g.gym_city].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
  const url = `${await siteOrigin()}/joc/${g.id}`;
  // the card shows the live score: a new address every few minutes, so previews are not stuck on an old one
  const image = `${url}/imagine${playing ? `?t=${Math.floor(new Date().getTime() / 300_000)}` : ""}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: "FiveCourt",
      locale: "ro_RO",
      title,
      description,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

/** Public page of one game: live score from the digital scoresheet, quarters and the latest baskets. */
export default async function PublicGamePage({
  params,
}: PageProps<"/joc/[id]">) {
  const data = await load((await params).id);
  if (!data) notFound();
  const { g, live } = data;
  const playing = live?.status === "live";
  // Video on air without the digital sheet: still a live game for the header.
  // eslint-disable-next-line react-hooks/purity -- server component, rendered per request
  const onAir = !playing && streamOnAir(g, Date.now());
  const liveNow = playing || onAir;
  const final = gameScore(g);
  const score =
    playing || (live && !final)
      ? { home: live!.home, away: live!.away }
      : final;
  const national = g.category_scope === "national";
  const international = g.competition === "international";
  const custom = g.competition === "custom" && !!g.organiser_slug;
  const stage = [g.tournament_name, publicGroupName(g.group_name), g.label]
    .filter(Boolean)
    .join(" · ");
  const homeWon = !playing && score ? score.home > score.away : false;
  const awayWon = !playing && score ? score.away > score.home : false;

  return (
    <>
      {playing && <AutoRefresh seconds={5} />}
      <Link
        href={
          custom
            ? `/c/${g.organiser_slug}/${g.competition_slug}`
            : international
              ? "/program?tip=international"
              : national
                ? `/campionatul-national?cat=${g.category_code}`
                : `/campionat/${g.category_code}`
        }
        className="mb-3 inline-block py-1 text-sm text-slate-500"
      >
        ←{" "}
        {custom
          ? g.competition_name
          : international
            ? "Meciuri internaționale"
            : national
              ? g.category_name
              : g.category_code}
      </Link>

      {/* Match Center header: white surface, navy ink, Court Orange accent bar while live */}
      <section
        className={`relative overflow-hidden rounded-3xl border bg-surface p-5 text-navy shadow-sm ${
          liveNow ? "border-court-orange" : "border-subtle"
        }`}
      >
        {liveNow && (
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-1.5 bg-court-orange"
          />
        )}
        <CourtLines className="pointer-events-none absolute inset-0 h-full w-full opacity-60" />
        <div className="relative flex items-center justify-between gap-2 text-xs text-muted">
          <span className="truncate">
            <span className="mr-1.5 rounded bg-navy px-1.5 py-0.5 font-bold text-white">
              {custom
                ? g.competition_name
                : international
                  ? `🌍 ${g.category_code}`
                  : national
                    ? g.category_name
                    : g.category_code}
            </span>
            {stage}
          </span>
          {playing ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-court-orange-strong px-2 py-0.5 font-bold text-white uppercase">
              <span
                aria-hidden
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-white"
              />
              Live · {periodLabel(live!.period)}
            </span>
          ) : onAir ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-court-orange-strong px-2 py-0.5 font-bold text-white uppercase">
              <span
                aria-hidden
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-white"
              />
              Live acum
            </span>
          ) : score ? (
            <span className="shrink-0 rounded-md bg-subtle-fill px-2 py-0.5 font-bold text-navy uppercase">
              {final?.forfeit ? "Neprezentare" : "Final"}
            </span>
          ) : (
            <span className="shrink-0 rounded-md bg-brand-900 px-2 py-0.5 font-display text-base font-bold text-white">
              {formatTime(g.starts_at!)}
            </span>
          )}
        </div>

        <div className="relative mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Side name={g.home_name} teamId={g.home_team_id} dim={awayWon} />
          <div className="text-center font-display text-5xl font-extrabold tracking-tight text-navy tabular-nums sm:text-6xl">
            {score ? (
              <>
                <span className={awayWon ? "text-slate-400" : ""}>
                  {score.home}
                </span>
                <span className="mx-1 text-slate-300">–</span>
                <span className={homeWon ? "text-slate-400" : ""}>
                  {score.away}
                </span>
              </>
            ) : (
              <span className="text-3xl text-slate-400">vs</span>
            )}
          </div>
          <Side name={g.away_name} teamId={g.away_team_id} dim={homeWon} />
        </div>

        {playing && (
          <p className="relative mt-3 text-center text-xs text-muted">
            Greșeli de echipă în {periodLabel(live!.period)}: {live!.home_fouls}{" "}
            – {live!.away_fouls} · se actualizează automat
          </p>
        )}
      </section>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <span className="capitalize">
          {longDay(g.starts_at!)} · {formatTime(g.starts_at!)}
        </span>
        {g.gym_name && (
          <a
            href={mapsLink({
              name: g.gym_name,
              city: g.gym_city ?? "",
              address: g.gym_address,
              maps_url: g.gym_maps_url,
            })}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:text-slate-900"
          >
            <MapPin className="h-4 w-4" aria-hidden />
            {g.gym_name}, {g.gym_city}
          </a>
        )}
      </div>

      {g.stream_url && (
        <Stream url={g.stream_url} playing={playing} done={!!g.is_done} />
      )}

      {live && live.quarters.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 font-display text-xl font-bold tracking-wide text-brand-900 uppercase">
            Scor pe sferturi
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-center text-sm tabular-nums">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Echipa</th>
                  {live.quarters.map((q) => (
                    <th key={q.period} className="px-2 py-2 font-semibold">
                      {periodLabel(q.period)}
                    </th>
                  ))}
                  <th className="px-3 py-2 font-bold text-slate-700">Total</th>
                </tr>
              </thead>
              <tbody>
                {(["home", "away"] as const).map((side) => (
                  <tr key={side} className="border-t border-slate-100">
                    <td className="max-w-40 truncate px-3 py-2 text-left font-medium">
                      {side === "home" ? g.home_name : g.away_name}
                    </td>
                    {live.quarters.map((q) => (
                      <td key={q.period} className="px-2 py-2">
                        {q[side]}
                      </td>
                    ))}
                    <td className="px-3 py-2 font-display text-lg font-bold">
                      {live[side]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {live && (live.players ?? []).length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 font-display text-xl font-bold tracking-wide text-brand-900 uppercase">
            Jucători
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {(["home", "away"] as const).map((side) => (
              <BoxScore
                key={side}
                team={side === "home" ? g.home_name : g.away_name}
                players={(live.players ?? []).filter((p) => p.side === side)}
              />
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Pct = puncte · 1p / 2p / 3p = coșuri reușite · Gr = greșeli
            personale · cu gri: nu a intrat încă în joc
          </p>
        </section>
      )}

      {live && live.feed.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 font-display text-xl font-bold tracking-wide text-brand-900 uppercase">
            {playing ? "Ultimele acțiuni" : "Acțiunile meciului"}
          </h2>
          <ol className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {live.feed.map((e, i) => (
              <li
                key={i}
                className={`flex items-center gap-3 px-4 py-2 text-sm ${e.side === "away" ? "flex-row-reverse text-right" : ""}`}
              >
                <span className="w-12 shrink-0 text-xs text-slate-400">
                  {periodLabel(e.period)}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {e.kind === "timeout" ? (
                    <span className="text-slate-500">
                      Time-out {e.side === "home" ? g.home_name : g.away_name}
                    </span>
                  ) : (
                    <>
                      <span className="font-mono font-semibold">#{e.nr}</span>{" "}
                      {e.name}
                    </>
                  )}
                </span>
                {e.kind === "score" && (
                  <span className="shrink-0 rounded-md bg-brand-100 px-2 py-0.5 font-display font-bold text-brand-800">
                    +{e.points}
                  </span>
                )}
              </li>
            ))}
          </ol>
          {!playing && live.feed.length >= 40 && (
            <p className="mt-1 text-xs text-slate-500">
              Ultimele 40 de acțiuni.
            </p>
          )}
        </section>
      )}

      {!live && !score && !international && (
        <p className="mt-5 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          Scorul apare aici în timp real dacă meciul se ține cu foaia de joc
          digitală.
        </p>
      )}
      {!g.is_done && !live && !liveNow && <GamesTeaser className="mt-5" />}
    </>
  );
}

/** The YouTube player (privacy-enhanced embed), or a button for other sites / channel links. */
function Stream({
  url,
  playing,
  done,
}: {
  url: string;
  playing: boolean;
  done: boolean;
}) {
  const embed = youtubeEmbedUrl(url);
  const title = playing
    ? "Transmisiune live"
    : done
      ? "Reluarea meciului"
      : "Transmisiune live";
  return (
    <section id="transmisiune" className="mt-5 scroll-mt-32">
      <h2 className="mb-2 font-display text-xl font-bold tracking-wide text-brand-900 uppercase">
        📺 {title}
      </h2>
      {embed ? (
        <>
          <div className="aspect-video overflow-hidden rounded-2xl bg-black shadow-sm">
            <iframe
              src={embed}
              title={title}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              loading="lazy"
            />
          </div>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="mt-1.5 inline-block text-xs text-slate-500 underline"
          >
            Deschide pe YouTube ↗
          </a>
        </>
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-2 rounded-2xl bg-live-600 px-4 py-4 font-bold text-white shadow-sm"
        >
          ▶ Urmărește pe {streamSite(url)} ↗
        </a>
      )}
    </section>
  );
}

/** Points, baskets by value and personal fouls of each player of one team (from the scoresheet). */
function BoxScore({
  team,
  players,
}: {
  team: string | null;
  players: BoxPlayer[];
}) {
  const total = (k: "points" | "p1" | "p2" | "p3" | "fouls") =>
    players.reduce((n, p) => n + p[k], 0);
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-sm tabular-nums">
        <thead className="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th className="px-3 py-2 text-left font-semibold" colSpan={2}>
              {team}
            </th>
            <th className="px-2 py-2 text-center font-bold text-slate-700">
              Pct
            </th>
            <th className="px-1.5 py-2 text-center font-semibold">1p</th>
            <th className="px-1.5 py-2 text-center font-semibold">2p</th>
            <th className="px-1.5 py-2 text-center font-semibold">3p</th>
            <th className="px-2 py-2 text-center font-semibold">Gr</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p, i) => (
            <tr
              key={i}
              className={`border-t border-slate-100 ${p.played ? "" : "bg-slate-50 text-slate-500"}`}
            >
              <td className="w-10 py-2 pl-3 font-mono font-semibold text-slate-500">
                #{p.nr}
              </td>
              <td className="max-w-36 truncate py-2 pr-2">
                {p.name}
                {p.captain && (
                  <span className="ml-1 text-xs text-slate-400">(C)</span>
                )}
              </td>
              <td
                className={`px-2 py-2 text-center font-display text-base font-bold ${p.played ? "text-brand-900" : "text-slate-500"}`}
              >
                {p.points}
              </td>
              <td className="px-1.5 py-2 text-center text-slate-600">
                {p.p1 || "–"}
              </td>
              <td className="px-1.5 py-2 text-center text-slate-600">
                {p.p2 || "–"}
              </td>
              <td className="px-1.5 py-2 text-center text-slate-600">
                {p.p3 || "–"}
              </td>
              <td className="px-2 py-2 text-center">
                <span
                  className={
                    p.fouls >= 5
                      ? "rounded bg-live-600 px-1.5 py-0.5 font-bold text-white"
                      : p.fouls === 4
                        ? "rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800"
                        : "text-slate-600"
                  }
                >
                  {p.fouls}
                </span>
              </td>
            </tr>
          ))}
          {players.length === 0 && (
            <tr>
              <td
                colSpan={7}
                className="px-3 py-3 text-center text-xs text-slate-400"
              >
                Lista nu a fost completată.
              </td>
            </tr>
          )}
        </tbody>
        {players.length > 0 && (
          <tfoot className="border-t border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <td className="px-3 py-2" colSpan={2}>
                Total
              </td>
              <td className="px-2 py-2 text-center font-display text-base font-bold text-brand-900">
                {total("points")}
              </td>
              <td className="px-1.5 py-2 text-center">{total("p1")}</td>
              <td className="px-1.5 py-2 text-center">{total("p2")}</td>
              <td className="px-1.5 py-2 text-center">{total("p3")}</td>
              <td className="px-2 py-2 text-center">{total("fouls")}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function Side({
  name,
  teamId,
  dim,
}: {
  name: string | null;
  teamId: string | null;
  dim: boolean;
}) {
  const body = (
    <>
      <TeamMark
        name={name ?? "?"}
        teamId={teamId}
        size="lg"
        className={dim ? "inline-flex grayscale" : ""}
      />
      <span
        className={`line-clamp-2 text-sm font-bold leading-tight sm:text-base ${dim ? "text-slate-500" : "text-navy"}`}
      >
        {name ?? "—"}
      </span>
    </>
  );
  // the losing side is greyed (not faded with opacity, which made the text unreadable)
  const cls = "flex min-w-0 flex-col items-center gap-2 text-center";
  return teamId ? (
    <Link href={`/echipa/${teamId}`} className={`${cls} hover:underline`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
