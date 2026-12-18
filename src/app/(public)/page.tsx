import Link from "next/link";
import { GameGrid } from "@/components/public/game-card";
import { GamesTeaser } from "@/components/public/games-teaser";
import { NewsCard } from "@/components/public/news-card";
import { SectionLink, SiteSection } from "@/components/public/tabs";
import { upcomingCutoff } from "@/lib/format";
import { getLiveScores, streamOnAir, type News, type PublicGame } from "@/lib/public-site";
import { AutoRefresh } from "@/components/public/auto-refresh";
import { createSupabasePublic } from "@/lib/supabase/public";

// title and description: the site defaults (root layout)

/** "2026–2027": the season starts in August. */
function season() {
  const now = new Date();
  const y = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${y}–${y + 1}`;
}

/** Public home page: category shortcuts, next games, latest results, news and the championships. */
/** Stream links shown on the home page: games from 4 hours ago up to 7 days ahead. */
function streamWindow() {
  const now = Date.now();
  return { from: new Date(now - 4 * 3600_000).toISOString(), to: new Date(now + 7 * 24 * 3600_000).toISOString() };
}

export default async function PublicHomePage() {
  const supabase = createSupabasePublic();
  const cutoff = new Date(upcomingCutoff()).toISOString();

  const [newsRes, recentRes, upcomingRes, playedRes, groupsRes, nationalRes, clubsRes] = await Promise.all([
    supabase.from("news").select("*").order("published_at", { ascending: false }).limit(3),
    supabase.from("public_games").select("*").eq("is_done", true).order("starts_at", { ascending: false }).limit(8),
    supabase.from("public_games").select("*").gte("starts_at", cutoff).eq("is_done", false).order("starts_at").limit(8),
    supabase.from("public_games").select("id", { count: "exact", head: true }).eq("is_done", true),
    supabase.from("public_groups").select("category_code, category_name, category_sort, tournament_name, group_id").limit(1000),
    supabase.from("public_games").select("category_code, category_name").eq("competition", "national").limit(2000),
    supabase.from("public_clubs").select("id", { count: "exact", head: true }),
  ]);
  // digital scoresheet: games being played now
  const live = await getLiveScores();
  const liveIds = Object.keys(live).filter((id) => live[id].status === "live");
  const { data: liveRows } = liveIds.length
    ? await supabase.from("public_games").select("*").in("id", liveIds).order("starts_at")
    : { data: [] };
  const liveGames = (liveRows ?? []) as PublicGame[];
  // games with a video stream: from 4 hours ago to the next 7 days
  const streamSpan = streamWindow();
  const { data: streamRows } = await supabase
    .from("public_games")
    .select("*")
    .not("stream_url", "is", null)
    .gte("starts_at", streamSpan.from)
    .lte("starts_at", streamSpan.to)
    .order("starts_at")
    .limit(10);
  const withStream = (streamRows ?? []) as PublicGame[];
  // "Live acum": live score from the digital sheet, or a video stream on air now
  const onAir = withStream.filter((g) => streamOnAir(g) && !liveIds.includes(g.id));
  const liveNow = [...liveGames, ...onAir].sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""));
  const liveNowIds = new Set(liveNow.map((g) => g.id));
  // the other streams: still to come, or replays of the last hours
  const streamGames = withStream.filter((g) => !liveNowIds.has(g.id)).slice(0, 6);

  const news = (newsRes.data ?? []) as News[];
  // per regional category: its latest tournament ("Turneul 2") and how many groups it has
  const byCategory = new Map<string, { code: string; name: string; sort: number; tournament: string; groups: Set<string> }>();
  for (const g of groupsRes.data ?? []) {
    if (!g.category_code) continue;
    const cur = byCategory.get(g.category_code);
    const t = g.tournament_name ?? "";
    if (!cur || t.localeCompare(cur.tournament, "ro", { numeric: true }) > 0) {
      byCategory.set(g.category_code, {
        code: g.category_code,
        name: g.category_name ?? g.category_code,
        sort: g.category_sort ?? 0,
        tournament: t,
        groups: new Set(g.group_id ? [g.group_id] : []),
      });
    } else if (t === cur.tournament && g.group_id) cur.groups.add(g.group_id);
  }
  const regional = [...byCategory.values()].sort((a, b) => a.sort - b.sort);
  const nationalCount = new Set((nationalRes.data ?? []).map((g) => g.category_code)).size;
  const upcoming = (upcomingRes.data ?? []) as PublicGame[];
  const recent = (recentRes.data ?? []) as PublicGame[];

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 px-5 py-6 text-white shadow-xl sm:px-10 sm:py-10">
        <CourtLines />
        <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/40 blur-3xl" />
        <div className="relative">
          <p className="font-display text-sm font-bold tracking-[0.18em] text-accent-400 uppercase">Sezonul {season()}</p>
          <h1 className="mt-1 font-display text-4xl leading-[0.95] font-extrabold tracking-wide uppercase sm:text-6xl">
            Tot baschetul, într-un loc
          </h1>
          <p className="mt-2 hidden max-w-xl text-base text-brand-100 sm:block sm:text-lg">
            Program, rezultate, clasamente și scor live: de la campionatele de copii și juniori la echipele de seniori și cupele europene.
          </p>
          <dl className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-brand-100">
            <Stat value={playedRes.count ?? 0} label="meciuri jucate" />
            <Stat value={regional.length + nationalCount} label="campionate" />
            <Stat value={clubsRes.count ?? 0} label="cluburi" />
          </dl>
        </div>
      </section>

      {liveNow.length > 0 && (
        <>
          {liveGames.length > 0 && <AutoRefresh seconds={15} />}
          <section className="mt-5 rounded-3xl border-2 border-live-600/40 bg-live-600/5 p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-display text-2xl leading-none font-extrabold tracking-wide text-live-700 uppercase sm:text-3xl">
              <span aria-hidden className="h-3 w-3 animate-pulse rounded-full bg-live-600" />
              Live acum
            </h2>
            <p className="mt-1 mb-3 text-sm text-slate-600">
              {[
                liveGames.length > 0 && "📊 scor live din foaia de joc",
                liveNow.some((g) => g.stream_url) && "📺 transmisiune video",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <GameGrid games={liveNow} live={live} empty="" />
          </section>
        </>
      )}

      {/* wraps onto more rows instead of scrolling sideways (hidden buttons are easy to miss) */}
      <nav aria-label="Categorii" className="mt-4 flex flex-wrap gap-2">
        {regional.map((c) => (
          <Link
            key={c.code}
            href={`/campionat/${c.code}`}
            className="shrink-0 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-display text-base font-bold tracking-wide text-brand-900 shadow-sm hover:border-brand-300"
          >
            {c.code}
          </Link>
        ))}
        {nationalCount > 0 && (
          <Link
            href="/campionatul-national"
            className="shrink-0 rounded-full border border-brand-900 bg-brand-900 px-3.5 py-1.5 font-display text-base font-bold tracking-wide text-white shadow-sm hover:bg-brand-800"
          >
            Național
          </Link>
        )}
      </nav>

      <Link
        href="/urmaresc"
        className="mt-4 flex items-center gap-3 rounded-2xl lg:hidden border border-accent-400/60 bg-accent-400/15 px-4 py-3 text-sm text-brand-900 hover:bg-accent-400/25"
      >
        <span aria-hidden className="text-2xl">⭐</span>
        <span className="min-w-0 flex-1">
          <b>Urmărește-ți echipele preferate</b>
          <span className="block text-xs text-slate-600">Notificări pe telefon: programul, începutul meciului și scorul final.</span>
        </span>
        <span aria-hidden className="text-lg">→</span>
      </Link>

      {news[0] && (
        <Link
          href={`/stiri/${news[0].slug}`}
          className="mt-2 flex items-center gap-3 rounded-2xl lg:hidden border border-slate-200 bg-white px-4 py-3 text-sm text-brand-900 shadow-sm hover:border-brand-300 hover:shadow-md"
        >
          <span className="shrink-0 rounded-full bg-brand-900 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">Știri</span>
          <span className="min-w-0 flex-1 truncate font-semibold">{news[0].title}</span>
          <span aria-hidden className="text-lg">→</span>
        </Link>
      )}

      {/* computers: games on the left (8/12), follow / mini-games / news in a sticky column on the right (4/12) */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 lg:col-span-8">
          {streamGames.length > 0 && (
            <SiteSection title="📺 Transmisiuni video">
              <GameGrid games={streamGames} byDay live={live} empty="" />
            </SiteSection>
          )}

          <SiteSection title="Următoarele meciuri" link={{ href: "/program", label: "Tot programul" }}>
            <GameGrid
              games={upcoming.filter((g) => !liveNowIds.has(g.id))}
              byDay
              live={live}
              empty="Nu sunt meciuri programate în perioada următoare."
            />
          </SiteSection>

          <GamesTeaser className="mt-4 lg:hidden" />

          {news.length > 0 && (
            <SiteSection title="Știri" link={{ href: "/stiri", label: "Toate știrile" }} className="lg:hidden">
              <div className="space-y-3">
                <NewsCard item={news[0]} featured />
                {news.length > 1 && (
                  <div className="grid gap-3 md:grid-cols-2">
                    {news.slice(1).map((n) => (
                      <NewsCard key={n.id} item={n} compact />
                    ))}
                  </div>
                )}
              </div>
            </SiteSection>
          )}

          <SiteSection title="Rezultate recente" link={{ href: "/program?vedere=rezultate", label: "Toate rezultatele" }}>
            <GameGrid games={recent} byDay live={live} empty="Nu s-a jucat încă niciun meci." />
          </SiteSection>
        </div>

        <aside className="hidden lg:sticky lg:top-20 lg:col-span-4 lg:mt-10 lg:block lg:self-start">
          <div className="space-y-4">
            <Link
              href="/urmaresc"
              className="flex items-center gap-3 rounded-2xl border border-accent-400/60 bg-accent-400/15 px-4 py-3 text-sm text-brand-900 hover:bg-accent-400/25"
            >
              <span aria-hidden className="text-2xl">⭐</span>
              <span className="min-w-0 flex-1">
                <b>Urmărește-ți echipele preferate</b>
                <span className="block text-xs text-slate-600">Notificări: programul, începutul meciului și scorul final.</span>
              </span>
            </Link>
            <GamesTeaser />
            {news.length > 0 && (
              <section aria-labelledby="side-news" className="rounded-2xl border border-subtle bg-surface p-4 shadow-sm">
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h2 id="side-news" className="font-display text-xl font-extrabold tracking-tight text-brand-900">
                    Știri
                  </h2>
                  <SectionLink href="/stiri">Toate știrile</SectionLink>
                </div>
                <div className="space-y-3">
                  <NewsCard item={news[0]} />
                  {news.slice(1).map((n) => (
                    <NewsCard key={n.id} item={n} compact />
                  ))}
                </div>
              </section>
            )}
          </div>
        </aside>
      </div>

      {regional.length > 0 && (
        <SiteSection title="Campionate regionale" link={{ href: "/regional", label: "Toate" }}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {regional.map((c) => (
              <Link
                key={c.code}
                href={`/campionat/${c.code}`}
                className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition hover:border-brand-300 hover:shadow-md"
              >
                <span className="min-w-0">
                  <span className="block font-display text-2xl leading-none font-extrabold tracking-wide text-brand-900">{c.code}</span>
                  <span className="mt-1 block truncate text-xs text-slate-500">{c.name}</span>
                  {c.tournament && (
                    <span className="mt-1 block text-xs font-semibold text-brand-700">
                      {c.tournament} · {c.groups.size} {c.groups.size === 1 ? "grupă" : "grupe"}
                    </span>
                  )}
                </span>
                <span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600">→</span>
              </Link>
            ))}
          </div>
        </SiteSection>
      )}
    </>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="sr-only">{label}</dt>
      <dd className="font-display text-2xl font-extrabold text-accent-400 tabular-nums">{value}</dd>
      <dd aria-hidden>{label}</dd>
    </div>
  );
}

/** Half of a basketball court, drawn faintly behind the hero text. */
function CourtLines() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 400 300"
      className="absolute -right-10 top-1/2 h-[130%] -translate-y-1/2 text-white/[0.07]"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
    >
      <rect x="2" y="2" width="396" height="296" rx="4" />
      <circle cx="2" cy="150" r="60" />
      <rect x="250" y="95" width="148" height="110" />
      <circle cx="250" cy="150" r="55" />
      <path d="M398 22 H340 A140 140 0 0 0 340 278 H398" />
      <circle cx="372" cy="150" r="10" />
    </svg>
  );
}
