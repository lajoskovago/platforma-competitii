"use server";

import { refresh } from "next/cache";
import { publicDataChanged } from "@/lib/supabase/public";
import { canAdminRegion, requireAdmin } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { getNextRound } from "@/lib/next-round";
import { notifyGroup } from "@/lib/notify";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Creates the Turneul 2 groups of one unit (region) of a category, as proposed or adjusted by the admin. */
export async function createNextRound(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const plan = await getNextRound(str(fd, "code"));
  const unit = plan?.units.find((u) => u.key === str(fd, "unit"));
  if (!plan || !unit) return { error: "Categoria nu a fost găsită." };
  if (!canAdminRegion(user, unit.region)) return { error: "Nu administrați această regiune." };
  if (unit.created.length) return { error: "Grupele au fost deja create." };
  if (!unit.ready) return { error: "Nu toate grupele din Turneul 1 au rezultatele introduse." };

  // every team of the proposal (and the unplaced ones) goes where the admin chose; "" = does not play
  const names = unit.proposal.map((g) => g.name);
  const order = [...unit.proposal.flatMap((g) => g.teams), ...unit.unplaced];
  const target = new Map<string, string[]>(names.map((n) => [n, []]));
  for (const t of order) {
    const to = str(fd, `team__${t.id}`);
    if (!to) continue;
    if (!target.has(to)) return { error: "Grupă necunoscută." };
    target.get(to)!.push(t.id);
  }
  const empty = names.filter((n) => target.get(n)!.length < 2);
  if (empty.length) return { error: `Grupa ${empty.join(", ")} are mai puțin de 2 echipe.` };

  const supabase = await createSupabaseServer();
  let tournamentId = plan.to?.id;
  if (!tournamentId) {
    const { data, error } = await supabase
      .from("tournaments")
      .insert({ category_id: plan.category.id, number: 2, name: "Turneul 2" })
      .select("id")
      .single();
    if (error) return dbError(error);
    tournamentId = data.id;
  }

  const { data: groups, error } = await supabase
    .from("groups")
    .insert(unit.proposal.map((g) => ({ tournament_id: tournamentId, name: g.name, region: g.region, sort_order: g.level })))
    .select("id, name");
  if (error) return dbError(error);

  const rows = groups.flatMap((g) => target.get(g.name)!.map((teamId, i) => ({ group_id: g.id, team_id: teamId, seed: i + 1 })));
  const { error: teamsError } = await supabase.from("group_teams").insert(rows);
  if (teamsError) {
    await supabase.from("groups").delete().in("id", groups.map((g) => g.id));
    return dbError(teamsError);
  }

  for (const g of groups) {
    await notifyGroup(
      g.id,
      `${plan.category.name} · Turneul 2: ${g.name}`,
      `Echipa voastră joacă Turneul 2 în ${g.name}. Vă puteți oferi să organizați turneul din pagina grupei.`,
      user.id,
    );
  }
  publicDataChanged();
  refresh();
  return { ok: `Au fost create ${groups.length} grupe pentru Turneul 2.` };
}

/** Removes the Turneul 2 groups of a unit, as long as nothing was organised in them yet. */
export async function deleteNextRound(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const plan = await getNextRound(str(fd, "code"));
  const unit = plan?.units.find((u) => u.key === str(fd, "unit"));
  if (!plan || !unit) return { error: "Categoria nu a fost găsită." };
  if (!canAdminRegion(user, unit.region)) return { error: "Nu administrați această regiune." };
  const ids = unit.created.map((g) => g.id);
  if (!ids.length) return { error: "Nu există grupe de șters." };

  const supabase = await createSupabaseServer();
  const [{ count: proposals }, { count: games }] = await Promise.all([
    supabase.from("hosting_proposals").select("id", { count: "exact", head: true }).in("group_id", ids),
    supabase.from("games").select("id", { count: "exact", head: true }).in("group_id", ids),
  ]);
  if ((proposals ?? 0) > 0 || (games ?? 0) > 0) {
    return { error: "Grupele au deja propuneri de organizare sau meciuri și nu mai pot fi șterse." };
  }
  const { error } = await supabase.from("groups").delete().in("id", ids);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Grupele Turneului 2 au fost șterse. Le puteți crea din nou." };
}
