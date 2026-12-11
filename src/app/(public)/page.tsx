import Link from "next/link";
import { GameGrid } from "@/components/public/game-card";
import { NewsCard } from "@/components/public/news-card";
import { SiteSection } from "@/components/public/tabs";
import { APP_NAME } from "@/lib/brand";
import { upcomingCutoff } from "@/lib/format";
import type { News, PublicGame } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

export const metadata = {
  title: `Baschet juvenil – rezultate, clasamente, program – ${APP_NAME}`,
  description:
    "Rezultatele, clasamentele și programul meciurilor de baschet juvenil: campionate regionale și Campionatul Național.",
};

/** "2026–2027": the season starts in August. */
function season() {
  const now = new Date();
  const y = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${y}–${y + 1}`;
}

/** Public home page: news, latest results, next games and the championships. */
export default async function PublicHomePage() {
  const supabase = createSupabasePublic();
  const cutoff = new Date(upcomingCutoff()).toISOString();

  const [newsRes, recentRes, upcomingRes, playedRes, groupsRes, nationalRes, clubsRes] = await Promise.all([
    supabase.from("news").select("*").order("published_at", { ascending: false }).limit(3),
    supabase.from("public_games").select("*").eq("is_done", true).order("starts_at", { ascending: false }).limit(6),
    supabase.from("public_games").select("*").gte("starts_at", cutoff).order("starts_at").limit(6),
    supabase.from("public_games").select("id", { count: "exact", head: true }).eq("is_done", true),
    supabase.from("public_groups").select("category_code, category_name, category_sort").limit(1000),
    supabase.from("public_games").select("category_code").eq("category_scope", "national").limit(2000),
    supabase.from("public_clubs").select("id", { count: "exact", head: true }),
  ]);

  const news = (newsRes.data ?? []) as News[];
  const regional = [...new Map((groupsRes.data ?? []).map((g) => [g.category_code, g] as const)).values()].sort(
    (a, b) => (a.category_sort ?? 0) - (b.category_sort ?? 0),
  );
  const nationalCount = new Set((nationalRes.data ?? []).map((g) => g.category_code)).size;

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <CourtLines />
        <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/40 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-live-600/20 blur-3xl" />
        <div className="relative">
          <p className="font-display text-sm font-bold tracking-[0.18em] text-accent-400 uppercase">Sezonul {season()}</p>
          <h1 className="mt-2 max-w-2xl font-display text-5xl leading-[0.95] font-extrabold tracking-wide uppercase sm:text-7xl">
            Baschet juvenil
          </h1>
          <p className="mt-4 max-w-xl text-base text-slate-300 sm:text-lg">
            Rezultate, clasamente și programul meciurilor din campionatele regionale și din Campionatul Național.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/regional" className="rounded-full bg-accent-400 px-5 py-2.5 text-sm font-bold text-brand-900 shadow-sm hover:bg-accent-300">
              Campionate regionale
            </Link>
            <Link
              href="/campionatul-national"
              className="rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/20"
            >
              Campionatul Național
            </Link>
          </div>
          <dl className="mt-8 grid max-w-lg grid-cols-3 gap-3">
            <Stat value={playedRes.count ?? 0} label="meciuri jucate" />
            <Stat value={regional.length + nationalCount} label="campionate" />
            <Stat value={clubsRes.count ?? 0} label="cluburi" />
          </dl>
        </div>
      </section>

      {news.length > 0 && (
        <SiteSection title="Știri" link={{ href: "/stiri", label: "Toate știrile" }}>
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
        <GameGrid games={(recentRes.data ?? []) as PublicGame[]} empty="Nu s-a jucat încă niciun meci." />
      </SiteSection>

      <SiteSection title="Următoarele meciuri" link={{ href: "/program", label: "Tot programul" }}>
        <GameGrid games={(upcomingRes.data ?? []) as PublicGame[]} empty="Nu sunt meciuri programate în perioada următoare." />
      </SiteSection>

      {regional.length > 0 && (
        <SiteSection title="Campionate regionale" link={{ href: "/regional", label: "Toate" }}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {regional.map((c) => (
              <Link
                key={c.category_code}
                href={`/campionat/${c.category_code}`}
                className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition hover:border-brand-300 hover:shadow-md"
              >
                <span>
                  <span className="block text-lg font-extrabold tracking-tight text-slate-900">{c.category_code}</span>
                  <span className="block text-xs text-slate-500">{c.category_name}</span>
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
    <div className="rounded-2xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-display text-3xl font-extrabold text-accent-400 tabular-nums">{value}</dd>
      <dd className="text-xs text-brand-100">{label}</dd>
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
