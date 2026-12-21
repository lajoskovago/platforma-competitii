import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarButton } from "@/components/public/calendar-button";
import { FollowButton } from "@/components/public/follow";
import { GameGrid } from "@/components/public/game-card";
import { RelatedNews } from "@/components/public/related-news";
import { SiteSection } from "@/components/public/tabs";
import { TeamMark } from "@/components/public/team-mark";
import { getLiveScores, type PublicGame } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";
import { siteOrigin } from "@/lib/site-url";

async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = createSupabasePublic();
  const [{ data: team }, { data: games }] = await Promise.all([
    supabase.from("public_teams").select("*").eq("team_id", id).maybeSingle(),
    supabase.from("public_games").select("*").or(`home_team_id.eq.${id},away_team_id.eq.${id}`).order("starts_at").limit(200),
  ]);
  if (!team) return null;
  const { data: club } = team.club_id ? await supabase.from("public_clubs").select("slug").eq("id", team.club_id).maybeSingle() : { data: null };
  return { team, games: (games ?? []) as PublicGame[], live: await getLiveScores(), clubSlug: club?.slug ?? null };
}

export async function generateMetadata({ params }: PageProps<"/echipa/[id]">): Promise<Metadata> {
  const data = await load((await params).id);
  if (!data) return { title: `Echipă` };
  const { team } = data;
  const title = `${team.team_name} · ${team.category_code}`;
  const description = `Programul, rezultatele și notificări pentru ${team.team_name} (${team.category_name}).`;
  const url = `${await siteOrigin()}/echipa/${team.team_id}`;
  const image = `${url}/imagine`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: "FiveCourt", locale: "ro_RO", title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** Public team page: its games and results, and the ⭐ follow button for notifications. */
export default async function PublicTeamPage({ params }: PageProps<"/echipa/[id]">) {
  const data = await load((await params).id);
  if (!data) notFound();
  const { team, games, live, clubSlug } = data;
  const national = team.category_scope === "national";
  const upcoming = games.filter((g) => !g.is_done);
  const results = games.filter((g) => g.is_done).reverse();
  const won = results.filter((g) => {
    if (g.status === "forfeit_home") return g.away_team_id === team.team_id;
    if (g.status === "forfeit_away") return g.home_team_id === team.team_id;
    if (g.home_score == null || g.away_score == null) return false;
    return g.home_team_id === team.team_id ? g.home_score > g.away_score : g.away_score > g.home_score;
  }).length;

  return (
    <>
      <Link
        href={national ? `/campionatul-national?cat=${team.category_code}` : `/campionat/${team.category_code}`}
        className="mb-3 inline-block py-1 text-sm text-slate-500"
      >
        ← {national ? team.category_name : team.category_code}
      </Link>

      <section className="rounded-3xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 p-5 text-white shadow-xl">
        <div className="flex items-center gap-4">
          <TeamMark name={team.team_name} teamId={team.team_id} size="lg" />
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-wide text-accent-400 uppercase">
              {national ? `Național · ${team.category_name}` : team.category_name}
            </p>
            <h1 className="font-display text-3xl leading-tight font-extrabold tracking-wide uppercase">{team.team_name}</h1>
            <p className="text-sm text-brand-100">
              {clubSlug ? (
                <Link href={`/cluburi/${clubSlug}`} className="font-semibold underline decoration-brand-300 underline-offset-2 hover:text-white">
                  {team.club_name}
                </Link>
              ) : (
                team.club_name
              )}
              {team.club_city ? `, ${team.club_city}` : ""}
            </p>
          </div>
        </div>
        {results.length > 0 && (
          <p className="mt-3 text-sm text-brand-100">
            {results.length} {results.length === 1 ? "meci jucat" : "meciuri jucate"} · {won} {won === 1 ? "victorie" : "victorii"}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-start gap-2">
          <FollowButton teamId={team.team_id} variant="dark" />
          <CalendarButton feedUrl={`${await siteOrigin()}/echipa/${team.team_id}/calendar`} />
        </div>
        <p className="mt-2 text-xs text-brand-100">
          Primiți o notificare cu o zi înainte de meci, la începutul meciului, la final și dacă se schimbă ora sau sala.
        </p>
      </section>

      <SiteSection title="Următoarele meciuri">
        <GameGrid games={upcoming} byDay live={live} showCategory={false} empty="Nu are meciuri programate." />
      </SiteSection>
      <SiteSection title="Rezultate">
        <GameGrid games={results} byDay live={live} showCategory={false} empty="Nu a jucat încă niciun meci." />
      </SiteSection>
      <RelatedNews teamId={team.team_id} />
    </>
  );
}
