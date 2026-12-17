"use server";

import { refresh } from "next/cache";
import { publicDataChanged } from "@/lib/supabase/public";
import { redirect } from "next/navigation";
import { canAdminRegion, requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { createSupabaseServer } from "@/lib/supabase/server";
import { notifyGroup } from "@/lib/notify";
import { notifyGameChanges, snapshotGames } from "@/lib/push";

/** The caller must administer the group's region (master: all). */
async function groupAdmin(groupId: string) {
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { data: g } = await supabase
    .from("group_overview")
    .select("group_id, group_name, region, tournament_id, category_id, category_name")
    .eq("group_id", groupId)
    .maybeSingle();
  if (!g || !canAdminRegion(user, g.region)) return null;
  return { user, supabase, group: g };
}

type Db = Awaited<ReturnType<typeof createSupabaseServer>>;

/** At most this many teams per group, unless the group is the only one of its tournament. */
const MAX_TEAMS = 4;

/** A team cannot leave a group where it has games or where it is the confirmed host. */
async function teamBusyInGroup(supabase: Db, groupId: string, teamId: string) {
  const [{ count: games }, { count: hosting }] = await Promise.all([
    supabase
      .from("games")
      .select("id", { count: "exact", head: true })
      .eq("group_id", groupId)
      .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`),
    supabase
      .from("hosting_proposals")
      .select("id", { count: "exact", head: true })
      .eq("group_id", groupId)
      .eq("team_id", teamId)
      .eq("status", "confirmed"),
  ]);
  if (games) return "Echipa are meciuri în această grupă. Ștergeți întâi meciurile ei din program.";
  if (hosting) return "Echipa este organizatorul confirmat al turneului. Anulați întâi confirmarea organizatorului.";
  return null;
}

/** A team leaving a group: its pending offers to host that group's tournament no longer apply. */
async function withdrawPendingOffers(supabase: Db, groupId: string, teamId: string) {
  const { data } = await supabase
    .from("hosting_proposals")
    .select("id")
    .eq("group_id", groupId)
    .eq("team_id", teamId)
    .eq("status", "pending");
  for (const p of data ?? []) {
    const { error } = await supabase.rpc("withdraw_proposal", { p_proposal_id: p.id });
    if (error) return error;
  }
  return null;
}

/** The group already has the maximum number of teams (single-group tournaments have no limit). */
async function groupFull(supabase: Db, groupId: string, tournamentId: string) {
  const [{ count: teams }, { count: groups }] = await Promise.all([
    supabase.from("group_teams").select("team_id", { count: "exact", head: true }).eq("group_id", groupId),
    supabase.from("groups").select("id", { count: "exact", head: true }).eq("tournament_id", tournamentId),
  ]);
  return (groups ?? 0) > 1 && (teams ?? 0) >= MAX_TEAMS;
}

/** Seeds of a group in their current order (seed, then name); `seeded` = the group uses seeds at all. */
async function seedOrder(supabase: Db, groupId: string) {
  const { data } = await supabase.from("group_teams").select("team_id, seed, team:teams(name)").eq("group_id", groupId);
  const rows = (data ?? []).sort(
    (a, b) =>
      (a.seed ?? Number.MAX_SAFE_INTEGER) - (b.seed ?? Number.MAX_SAFE_INTEGER) ||
      (a.team?.name ?? "").localeCompare(b.team?.name ?? "", "ro"),
  );
  return { ids: rows.map((r) => r.team_id), seeded: rows.some((r) => r.seed != null) };
}

/** Writes seeds 1..n in the given order. */
async function writeSeeds(supabase: Db, groupId: string, ids: string[]) {
  for (const [i, teamId] of ids.entries()) {
    const { error } = await supabase.from("group_teams").update({ seed: i + 1 }).eq("group_id", groupId).eq("team_id", teamId);
    if (error) return error;
  }
  return null;
}

/** Renumbers 1..n after a team left (groups without seeds stay without). */
async function compactSeeds(supabase: Db, groupId: string) {
  const { ids, seeded } = await seedOrder(supabase, groupId);
  return seeded ? writeSeeds(supabase, groupId, ids) : null;
}

/**
 * Puts a team in a group: moves it out of its current group of the same tournament (if any),
 * withdrawing its pending hosting offers there; it gets the last seed of the new group.
 */
async function placeTeam(
  ctx: NonNullable<Awaited<ReturnType<typeof groupAdmin>>>,
  teamId: string,
  groupId: string,
): Promise<ActionState> {
  const { supabase, user, group } = ctx;
  const { data: team } = await supabase.from("teams").select("id, name, category_id").eq("id", teamId).maybeSingle();
  if (!team || team.category_id !== group.category_id) return { error: "Echipa nu este din această categorie." };

  const { data: current } = await supabase
    .from("group_teams")
    .select("group_id, groups!inner(name, region, tournament_id)")
    .eq("team_id", teamId)
    .eq("groups.tournament_id", group.tournament_id!);
  const from = current?.[0];
  if (from?.group_id === groupId) return { error: "Echipa este deja în această grupă." };
  if (from && !canAdminRegion(user, from.groups.region)) return { error: `Nu administrați grupa ${from.groups.name}.` };
  if (await groupFull(supabase, groupId, group.tournament_id!)) {
    return { error: `Grupa are deja ${MAX_TEAMS} echipe (maximul, când turneul are mai multe grupe).` };
  }

  if (from) {
    const busy = await teamBusyInGroup(supabase, from.group_id, teamId);
    if (busy) return { error: `Nu se poate muta din ${from.groups.name}: ${busy}` };
    const wErr = await withdrawPendingOffers(supabase, from.group_id, teamId);
    if (wErr) return dbError(wErr);
    const { error } = await supabase.from("group_teams").delete().eq("group_id", from.group_id).eq("team_id", teamId);
    if (error) return dbError(error);
    const sErr = await compactSeeds(supabase, from.group_id);
    if (sErr) return dbError(sErr);
  }

  const target = await seedOrder(supabase, groupId);
  const { error } = await supabase
    .from("group_teams")
    .insert({ group_id: groupId, team_id: teamId, seed: target.seeded ? target.ids.length + 1 : null });
  if (error) return dbError(error);

  const title = `${group.category_name} · ${group.group_name}`;
  await notifyGroup(
    groupId,
    title,
    from ? `${team.name} a fost mutată din ${from.groups.name} în ${group.group_name}.` : `${team.name} a fost adăugată în grupă.`,
    user.id,
  );
  if (from) {
    await notifyGroup(
      from.group_id,
      `${group.category_name} · ${from.groups.name}`,
      `${team.name} a fost mutată în ${group.group_name}.`,
      user.id,
    );
  }
  publicDataChanged();
  refresh();
  const { count: games } = await supabase.from("games").select("id", { count: "exact", head: true }).eq("group_id", groupId);
  const note = games ? " Grupa are deja meciuri: adăugați și meciurile echipei în program." : "";
  return { ok: `${team.name} a fost ${from ? `mutată în ${group.group_name}` : "adăugată în grupă"}.${note}` };
}

export async function updateGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await groupAdmin(str(fd, "group_id"));
  if (!ctx) return { error: "Nu administrați această grupă." };
  const name = str(fd, "name");
  if (!name) return { error: "Completați numele grupei." };
  const regionIn = str(fd, "region");
  const region: "SR5" | "SR6" | null = regionIn === "SR5" || regionIn === "SR6" ? regionIn : null;
  // only the master admin changes the region (a regional admin would lose access to the group)
  const changes = ctx.user.isMaster
    ? { name, notes: str(fd, "notes") || null, region }
    : { name, notes: str(fd, "notes") || null };
  const { error } = await ctx.supabase.from("groups").update(changes).eq("id", ctx.group.group_id!);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Grupa a fost salvată." };
}

export async function addTeamToGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const ctx = await groupAdmin(groupId);
  if (!ctx) return { error: "Nu administrați această grupă." };
  const teamId = str(fd, "team_id");
  if (!teamId) return { error: "Alegeți echipa." };
  return placeTeam(ctx, teamId, groupId);
}

/** From the team's current group: move it to another group of the same tournament. */
export async function moveTeamToGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  const toId = str(fd, "to_group_id");
  if (!toId) return { error: "Alegeți grupa în care se mută echipa." };
  const ctx = await groupAdmin(toId);
  if (!ctx) return { error: "Nu administrați grupa aleasă." };
  const { data: from } = await ctx.supabase.from("groups").select("tournament_id").eq("id", str(fd, "group_id")).maybeSingle();
  if (from?.tournament_id !== ctx.group.tournament_id) return { error: "Se poate muta doar într-o grupă a aceluiași turneu." };
  return placeTeam(ctx, str(fd, "team_id"), toId);
}

/** Moves a team one place up or down in the group's seed order (1 = strongest). */
export async function moveSeed(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const ctx = await groupAdmin(groupId);
  if (!ctx) return { error: "Nu administrați această grupă." };
  const { ids } = await seedOrder(ctx.supabase, groupId);
  const i = ids.indexOf(str(fd, "team_id"));
  const j = str(fd, "dir") === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return {};
  [ids[i], ids[j]] = [ids[j], ids[i]];
  const error = await writeSeeds(ctx.supabase, groupId, ids);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return {};
}

export async function removeTeamFromGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const ctx = await groupAdmin(groupId);
  if (!ctx) return { error: "Nu administrați această grupă." };
  const teamId = str(fd, "team_id");
  const busy = await teamBusyInGroup(ctx.supabase, groupId, teamId);
  if (busy) return { error: busy };
  const wErr = await withdrawPendingOffers(ctx.supabase, groupId, teamId);
  if (wErr) return dbError(wErr);
  const { error } = await ctx.supabase.from("group_teams").delete().eq("group_id", groupId).eq("team_id", teamId);
  if (error) return dbError(error);
  const sErr = await compactSeeds(ctx.supabase, groupId);
  if (sErr) return dbError(sErr);
  publicDataChanged();
  refresh();
  return { ok: "Echipa a fost scoasă din grupă." };
}

/** A new, empty group in the same tournament and region as this one. */
export async function createSiblingGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await groupAdmin(str(fd, "group_id"));
  if (!ctx) return { error: "Nu administrați această grupă." };
  const name = str(fd, "name");
  if (!name) return { error: "Completați numele grupei noi." };
  const { data: last } = await ctx.supabase
    .from("groups")
    .select("sort_order")
    .eq("tournament_id", ctx.group.tournament_id!)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await ctx.supabase
    .from("groups")
    .insert({
      tournament_id: ctx.group.tournament_id!,
      name,
      region: ctx.group.region,
      sort_order: (last?.sort_order ?? 0) + 1,
    })
    .select("id")
    .single();
  if (error) return dbError(error);
  redirect(`/grupa/${data.id}`);
}

export async function deleteGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const ctx = await groupAdmin(groupId);
  if (!ctx) return { error: "Nu administrați această grupă." };
  const [{ count: games }, { count: proposals }] = await Promise.all([
    ctx.supabase.from("games").select("id", { count: "exact", head: true }).eq("group_id", groupId),
    ctx.supabase.from("hosting_proposals").select("id", { count: "exact", head: true }).eq("group_id", groupId),
  ]);
  if (games || proposals) {
    return { error: "Grupa are propuneri de organizare sau meciuri și nu poate fi ștearsă." };
  }
  const { error } = await ctx.supabase.from("groups").delete().eq("id", groupId);
  if (error) return dbError(error);
  redirect("/admin");
}

/** Admin: change date / gym of a tournament with a confirmed organiser (organiser stays confirmed). */
export async function adminUpdateTournament(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const ctx = await groupAdmin(groupId);
  if (!ctx) return { error: "Nu administrați această grupă." };

  const start = str(fd, "start_date");
  const end = str(fd, "end_date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return { error: "Alegeți data turneului." };
  if (end && end < start) return { error: "Data de final este înaintea datei de început." };

  // gym: existing or a new one
  let gymId = str(fd, "gym_id");
  if (!gymId || gymId === "new") {
    const name = str(fd, "gym_name");
    const city = str(fd, "gym_city");
    if (!name || !city) return { error: "Alegeți o sală din listă sau completați numele și orașul sălii noi." };
    const { data: gym, error } = await ctx.supabase
      .from("gyms")
      .insert({
        name,
        city,
        address: str(fd, "gym_address") || null,
        maps_url: str(fd, "gym_maps_url") || null,
        created_by: ctx.user.id,
      })
      .select("id")
      .single();
    if (error) return dbError(error);
    gymId = gym.id;
  }

  const before = await snapshotGames({ groupId });
  const { error } = await ctx.supabase.rpc("admin_update_tournament", {
    p_group_id: groupId,
    p_gym_id: gymId,
    p_start_date: start,
    p_end_date: end || undefined,
    p_notes: str(fd, "notes") || undefined,
    p_move_games: fd.get("move_games") === "on",
  });
  if (error) return dbError(error);
  await notifyGameChanges(before); // push to officials confirmed on games that moved
  await notifyGroup(groupId, "Turneu modificat", "Administratorul a modificat data sau sala turneului.", ctx.user.id);
  redirect(`/grupa/${groupId}`);
}
