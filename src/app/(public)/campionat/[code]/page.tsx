import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Home, MapPin } from "lucide-react";
import { GameGrid } from "@/components/public/game-card";
import { RelatedNews } from "@/components/public/related-news";
import { WhatsAppShare } from "@/components/public/share-buttons";
import { StandingsTable } from "@/components/public/standings";
import { ChipLinks, LinkTabs } from "@/components/public/tabs";
import { formatDateRange, mapsLink } from "@/lib/format";
import { getLiveScores, publicGroupName, toRankGame, type PublicGame, type PublicGroup } from "@/lib/public-site";
import { rankGroup, type GroupRanking } from "@/lib/ranking";
import { groupProgramText, groupResultsText } from "@/lib/share-text";
import { siteOrigin } from "@/lib/site-url";
import { createSupabasePublic } from "@/lib/supabase/public";

export async function generateMetadata({ params }: PageProps<"/campionat/[code]">) {
  const { code } = await params;
  return {
    title: `${decodeURIComponent(code).toUpperCase()} – clasamente, rezultate și program`,
  };
}

const TABS = [
  { key: "clasamente", label: "Clasamente" },
  { key: "rezultate", label: "Rezultate" },
  { key: "program", label: "Program" },
] as const;

/** Public page of one regional championship: standings, results and program of a tournament. */
export default async function ChampionshipPage({ params, searchParams }: PageProps<"/campionat/[code]">) {
  const { code: raw } = await params;
  const sp = (await searchParams) as Record<string, string | undefined>;
  const code = decodeURIComponent(raw).toUpperCase();
  const supabase = createSupabasePublic();
  const live = await getLiveScores(supabase);

  const { data: all } = await supabase
    .from("public_groups")
    .select("*")
    .eq("category_code", code)
    .order("sort_order")
    .order("group_name");
  if (!all?.length) notFound();

  const tournaments = [...new Map(all.map((g) => [g.tournament_number ?? 1, g.tournament_name ?? ""] as const)).entries()].sort(
    (a, b) => a[0] - b[0],
  );
  const latest = tournaments[tournaments.length - 1][0];
  const wanted = Number(sp.turneu);
  const current = tournaments.some(([n]) => n === wanted) ? wanted : latest;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "clasamente";
  const groups = all.filter((g) => (g.tournament_number ?? 1) === current);

  const groupIds = groups.map((g) => g.group_id!);
  const [{ data: teams }, { data: gamesData }] = await Promise.all([
    supabase.from("public_group_teams").select("*").in("group_id", groupIds),
    supabase.from("public_games").select("*").in("group_id", groupIds).order("starts_at"),
  ]);
  const games = (gamesData ?? []) as PublicGame[];
  const [origin, { data: cat }] = await Promise.all([
    siteOrigin(),
    supabase
      .from("public_categories")
      .select("category_id")
      .eq("category_code", code)
      .neq("category_scope", "national")
      .limit(1)
      .maybeSingle(),
  ]);

  const href = (over: { turneu?: number; tab?: string }) => {
    const p = new URLSearchParams();
    const t = over.turneu ?? current;
    if (t !== latest) p.set("turneu", String(t));
    const tb = over.tab ?? tab;
    if (tb !== "clasamente") p.set("tab", tb);
    const q = p.toString();
    return q ? `/campionat/${code}?${q}` : `/campionat/${code}`;
  };

  const played = games.filter((g) => g.is_done).length;
  const pageUrl = (t: string) => `${origin}${href({ tab: t })}`;
  /** Standings of a group (seed order before the first result) and team names. */
  const rankingOf = (g: PublicGroup): { ranking: GroupRanking; name: (id: string) => string } => {
    const gTeams = (teams ?? []).filter((t) => t.group_id === g.group_id);
    const names = new Map(gTeams.map((t) => [t.team_id!, t.team_name!]));
    const name = (id: string) => names.get(id) ?? "?";
    const gGames = games.filter((x) => x.group_id === g.group_id);
    const ranking = rankGroup([...names.keys()], gGames.map(toRankGame), name);
    if (!ranking.placings.some((p) => p.played > 0)) {
      const seed = new Map(gTeams.map((t) => [t.team_id!, t.seed ?? 99]));
      ranking.placings.sort((a, b) => seed.get(a.teamId)! - seed.get(b.teamId)! || name(a.teamId).localeCompare(name(b.teamId), "ro"));
    }
    return { ranking, name };
  };

  return (
    <>
      <Link href="/regional" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        ← Campionate regionale
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-brand-700">Campionat regional · {code}</p>
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">{all[0].category_name}</h1>
        </div>
        <p className="text-sm text-slate-500">
          {groups.length} {groups.length === 1 ? "grupă" : "grupe"} · {played} / {games.length} meciuri jucate
        </p>
      </div>

      {tournaments.length > 1 && (
        <div className="mt-4">
          <ChipLinks
            active={String(current)}
            items={tournaments.map(([n, name]) => ({ key: String(n), label: name, href: href({ turneu: n }) }))}
          />
        </div>
      )}

      <div className="mt-4">
        <LinkTabs active={tab} items={TABS.map((t) => ({ key: t.key, label: t.label, href: href({ tab: t.key }) }))} />
      </div>

      <div className="mt-6">
        {tab === "clasamente" && (
          <div className="grid gap-4 lg:grid-cols-2">
            {groups.map((g) => {
              const { ranking, name } = rankingOf(g);
              const gGames = games.filter((x) => x.group_id === g.group_id);
              return (
                <section key={g.group_id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <GroupHeader g={g} status={ranking.complete ? "Încheiată" : gGames.some((x) => x.is_done) ? "În desfășurare" : null} />
                  <div className="mt-3">
                    <StandingsTable ranking={ranking} teamName={name} />
                  </div>
                  {ranking.byFinals && <p className="mt-2 text-xs text-slate-400">Locurile 1–4 sunt decise de finale.</p>}
                  {gGames.some((x) => x.is_done) && (
                    <div className="mt-3">
                      <WhatsAppShare
                        label="Trimite rezultatele și clasamentul"
                        text={groupResultsText({ ...g, category_code: code }, gGames, ranking, name, pageUrl("clasamente"))}
                      />
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {tab !== "clasamente" && (
          <div className="space-y-8">
            {groups.map((g) => {
              const list = games.filter((x) => x.group_id === g.group_id && (tab === "rezultate" ? x.is_done : !x.is_done));
              if (!list.length) return null;
              return (
                <section key={g.group_id}>
                  <div className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <GroupHeader g={g} status={null} />
                    <div className="mt-3">
                      {tab === "program" ? (
                        <WhatsAppShare
                          label="Trimite programul pe WhatsApp"
                          text={groupProgramText({ ...g, category_code: code }, list, pageUrl("program"))}
                        />
                      ) : (
                        (() => {
                          const { ranking, name } = rankingOf(g);
                          return (
                            <WhatsAppShare
                              label="Trimite rezultatele și clasamentul"
                              text={groupResultsText(
                                { ...g, category_code: code },
                                games.filter((x) => x.group_id === g.group_id),
                                ranking,
                                name,
                                pageUrl("rezultate"),
                              )}
                            />
                          );
                        })()
                      )}
                    </div>
                  </div>
                  <GameGrid games={tab === "rezultate" ? [...list].reverse() : list} showCategory={false} live={live} empty="" />
                </section>
              );
            })}
            {(() => {
              const none = groups.filter(
                (g) => !games.some((x) => x.group_id === g.group_id && (tab === "rezultate" ? x.is_done : !x.is_done)),
              );
              if (!none.length) return null;
              const all = none.length === groups.length;
              const text =
                tab === "rezultate"
                  ? all
                    ? "Niciun rezultat încă în acest turneu."
                    : `Fără rezultate încă: ${none.map((g) => publicGroupName(g.group_name)).join(", ")}.`
                  : all
                    ? games.length
                      ? "Toate meciurile turneului s-au jucat."
                      : "Programul turneului nu este publicat încă."
                    : `Fără meciuri programate: ${none.map((g) => publicGroupName(g.group_name)).join(", ")}.`;
              return <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">{text}</p>;
            })()}
          </div>
        )}
      </div>

      <RelatedNews categoryId={cat?.category_id} />
    </>
  );
}

/** Group name, region and where / when its tournament is played. */
function GroupHeader({ g, status }: { g: PublicGroup; status: string | null }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">{publicGroupName(g.group_name)}</h2>
        <span className="flex gap-1.5">
          {status && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                status === "Încheiată" ? "bg-slate-900 text-white" : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {status}
            </span>
          )}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        {g.host_name ? (
          <>
            <span className="inline-flex items-center gap-1">
              <Home className="h-3.5 w-3.5" aria-hidden /> {g.host_name}
            </span>
            {g.start_date && (
              <span className="inline-flex items-center gap-1 capitalize">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden /> {formatDateRange(g.start_date, g.end_date)}
              </span>
            )}
            {g.gym_name && (
              <a
                href={mapsLink({ name: g.gym_name, city: g.gym_city ?? "", address: g.gym_address, maps_url: g.gym_maps_url })}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-slate-800"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden /> {g.gym_name}, {g.gym_city}
              </a>
            )}
          </>
        ) : (
          <span>Organizatorul turneului nu este stabilit încă.</span>
        )}
      </div>
    </div>
  );
}
