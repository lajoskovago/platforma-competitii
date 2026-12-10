import "server-only";
import { createSupabaseServer } from "@/lib/supabase/server";
import { rankGroup } from "@/lib/ranking";
import { RULES_T2, planUnit, type SourceGroup, type UnitPlan } from "@/lib/next-round-rules";

export { RULES_T2 };
export type { ProposedGroup, ProposedTeam, SourceGroup, UnitPlan } from "@/lib/next-round-rules";

const placeWord = (p: number) => `Locul ${p}`;

/** Everything the "next tournament" page needs for one regional category (Turneul 1 -> Turneul 2). */
export async function getNextRound(code: string) {
  const supabase = await createSupabaseServer();
  const { data: category } = await supabase
    .from("categories")
    .select("id, code, name")
    .eq("scope", "regional")
    .eq("code", code)
    .maybeSingle();
  if (!category) return null;
  const rule = RULES_T2[category.code] ?? null;

  const { data: tournaments } = await supabase
    .from("tournaments")
    .select("id, number, name")
    .eq("category_id", category.id)
    .in("number", [1, 2]);
  const from = tournaments?.find((t) => t.number === 1) ?? null;
  const to = tournaments?.find((t) => t.number === 2) ?? null;

  const { data: groups } = from
    ? await supabase
        .from("groups")
        .select("id, name, region, sort_order, group_teams(team:teams(id, name))")
        .eq("tournament_id", from.id)
        .order("sort_order")
        .order("name")
    : { data: [] };
  const groupIds = (groups ?? []).map((g) => g.id);
  const { data: games } = groupIds.length
    ? await supabase
        .from("games")
        .select("group_id, label, home_team_id, away_team_id, home_label, away_label, status, home_score, away_score")
        .in("group_id", groupIds)
    : { data: [] };
  const { data: existing } = to
    ? await supabase.from("groups").select("id, name, region").eq("tournament_id", to.id).order("sort_order").order("name")
    : { data: [] };

  const sources: SourceGroup[] = (groups ?? []).map((g) => {
    const names = new Map(g.group_teams.map((gt) => [gt.team!.id, gt.team!.name]));
    const teamName = (id: string) => names.get(id) ?? "?";
    return {
      id: g.id,
      name: g.name,
      region: g.region,
      teamName,
      ranking: rankGroup(
        [...names.keys()],
        (games ?? []).filter((x) => x.group_id === g.id),
        teamName,
      ),
    };
  });

  let units: UnitPlan[] = [];
  if (rule?.kind === "regroup") {
    units = rule.units.map((u) => {
      const src = u.sources === "any" ? sources : sources.filter((s) => s.region === u.sources);
      const plan = planUnit(u, src);
      // by region, not by name: groups may be renamed or added by hand after creation
      return { ...plan, created: (existing ?? []).filter((e) => e.region === u.region) };
    });
  } else if (rule?.kind === "same") {
    units = [
      {
        key: "all",
        label: "Grupa unică",
        region: sources.every((s) => s.region === sources[0]?.region) ? (sources[0]?.region ?? null) : null,
        sources,
        proposal: sources.map((s, i) => ({
          name: s.name,
          region: s.region,
          level: i + 1,
          teams: s.ranking.placings.map((p) => ({
            id: p.teamId,
            name: s.teamName(p.teamId),
            reason: `${placeWord(p.place)} · ${s.name}`,
            seed: p.place,
          })),
        })),
        unplaced: [],
        ready: sources.length > 0 && sources.every((s) => s.ranking.complete),
        created: existing ?? [],
      },
    ];
  }

  return { category, rule, from, to, units };
}

export type NextRound = NonNullable<Awaited<ReturnType<typeof getNextRound>>>;
