import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandHeader, SponsorStrip } from "@/components/public/championship-brand";
import { GameGrid } from "@/components/public/game-card";
import { StandingsTable } from "@/components/public/standings";
import { LinkTabs } from "@/components/public/tabs";
import { getLiveScores, toRankGame, type PublicGame } from "@/lib/public-site";
import { rankGroup } from "@/lib/ranking";
import { createSupabasePublic } from "@/lib/supabase/public";

const TABS = [
  { key: "clasament", label: "Clasament" },
  { key: "rezultate", label: "Rezultate" },
  { key: "program", label: "Program" },
] as const;

async function load(slug: string, competition: string) {
  const supabase = createSupabasePublic();
  const { data: comp } = await supabase
    .from("public_competitions")
    .select("*")
    .eq("organiser_slug", slug)
    .eq("slug", competition)
    .maybeSingle();
  return { supabase, comp };
}

export async function generateMetadata({ params }: PageProps<"/c/[slug]/[competition]">) {
  const { slug, competition } = await params;
  const { comp } = await load(slug, competition);
  if (!comp) return {};
  return {
    title: `${comp.name} ${comp.season} – clasament, rezultate și program`,
    description: `${comp.name}, organizat de ${comp.organiser_name}: clasament, rezultate și programul meciurilor.`,
  };
}

/** Public page of one custom competition: standings, results and program, in the organiser's colours. */
export default async function CompetitionPublicPage({ params, searchParams }: PageProps<"/c/[slug]/[competition]">) {
  const { slug, competition } = await params;
  const sp = (await searchParams) as Record<string, string | undefined>;
  const { supabase, comp } = await load(slug, competition);
  if (!comp) notFound();
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "clasament";

  const [{ data: stages }, { data: groups }, { data: teams }, { data: gamesData }, { data: sponsors }, live] = await Promise.all([
    supabase.from("public_stages").select("*").eq("competition_id", comp.id!).order("position"),
    supabase.from("public_stage_groups").select("*").eq("competition_id", comp.id!).order("position"),
    supabase.from("public_stage_group_teams").select("*"),
    supabase.from("public_games").select("*").eq("competition_id", comp.id!).order("starts_at"),
    supabase
      .from("public_sponsors")
      .select("*")
      .eq("organiser", comp.organiser!)
      .or(`competition_id.is.null,competition_id.eq.${comp.id}`)
      .order("position"),
    getLiveScores(),
  ]);
  const games = (gamesData ?? []) as PublicGame[];
  const groupIds = new Set((groups ?? []).map((g) => g.id));
  const members = (teams ?? []).filter((t) => groupIds.has(t.group_id));
  const names = new Map(members.map((t) => [t.team_id!, t.team_name!]));
  const name = (id: string) => names.get(id) ?? "?";
  const played = games.filter((g) => g.is_done).length;
  const href = (t: string) => (t === "clasament" ? `/c/${slug}/${competition}` : `/c/${slug}/${competition}?tab=${t}`);

  return (
    <>
      <Link href={`/c/${slug}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        ← {comp.organiser_name}
      </Link>
      <div className="mt-2">
        <BrandHeader
          banner={comp.banner_path}
          logo={comp.logo_path}
          kicker={`${comp.organiser_name} · Sezonul ${comp.season}`}
          title={comp.name!}
          accent={comp.accent}
        >
          <p className="mt-1 text-sm text-slate-500">
            {names.size} echipe · {played} / {games.length} meciuri jucate
          </p>
        </BrandHeader>
      </div>

      {comp.about && <p className="mt-4 whitespace-pre-line text-slate-700">{comp.about}</p>}

      <div className="mt-5">
        <LinkTabs active={tab} items={TABS.map((t) => ({ key: t.key, label: t.label, href: href(t.key) }))} />
      </div>

      <div className="mt-6 space-y-8">
        {(stages ?? []).map((s) => {
          const sGroups = (groups ?? []).filter((g) => g.stage_id === s.id);
          return (
            <section key={s.id}>
              {(stages ?? []).length > 1 && <h2 className="mb-3 font-display text-2xl font-extrabold text-navy">{s.name}</h2>}
              {tab === "clasament" ? (
                s.kind === "knockout" ? (
                  <GameGrid
                    games={games.filter((g) => sGroups.some((x) => x.id === g.stage_group_id))}
                    showCategory={false}
                    live={live}
                    empty="Meciurile din această fază apar aici după ce sunt stabilite."
                  />
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {sGroups.map((g) => {
                      const ids = members.filter((t) => t.group_id === g.id).map((t) => t.team_id!);
                      const gGames = games.filter((x) => x.stage_group_id === g.id);
                      const ranking = rankGroup(ids, gGames.map(toRankGame), name);
                      if (!ranking.placings.some((p) => p.played > 0)) {
                        ranking.placings.sort((a, b) => name(a.teamId).localeCompare(name(b.teamId), "ro"));
                      }
                      return (
                        <section key={g.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                          {sGroups.length > 1 && <h3 className="font-display text-lg font-bold text-navy">{g.name}</h3>}
                          <StandingsTable ranking={ranking} teamName={name} />
                        </section>
                      );
                    })}
                  </div>
                )
              ) : (
                (() => {
                  const list = games.filter(
                    (g) => sGroups.some((x) => x.id === g.stage_group_id) && (tab === "rezultate" ? g.is_done : !g.is_done),
                  );
                  return (
                    <GameGrid
                      games={tab === "rezultate" ? [...list].reverse() : list}
                      showCategory={false}
                      byDay={tab === "program"}
                      live={live}
                      empty={tab === "rezultate" ? "Niciun rezultat încă." : "Nu mai sunt meciuri programate."}
                    />
                  );
                })()
              )}
            </section>
          );
        })}
        {(stages ?? []).length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Programul apare aici în curând.
          </p>
        )}
      </div>

      <SponsorStrip sponsors={sponsors ?? []} />
    </>
  );
}
