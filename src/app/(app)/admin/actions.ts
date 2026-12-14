"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { normaliseEidUrl } from "@/lib/eid-qr";
import { refreshEid } from "@/lib/frb-eid";
import { createSupabaseAdmin, createSupabaseMailer, createSupabaseServer } from "@/lib/supabase/server";
import { authEmailError, dbError, str, type ActionState } from "@/lib/action-state";
import { bucharestToISO, readSkills } from "@/lib/format";

const region = (v: string) => (v === "SR5" || v === "SR6" ? v : null);

// ---------------------------------------------------------------------------
// Clubs, teams, groups (RLS: admin only)
// ---------------------------------------------------------------------------
export async function createClub(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return { error: "Completați numele clubului." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("clubs")
    .insert({ name, city: str(fd, "city") || null, region: region(str(fd, "region")) });
  if (error) return dbError(error);
  refresh();
  return { ok: `Clubul „${name}” a fost adăugat.` };
}

export async function updateClub(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return { error: "Completați numele clubului." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("clubs")
    .update({ name, city: str(fd, "city") || null, region: region(str(fd, "region")) })
    .eq("id", str(fd, "club_id"));
  if (error) return dbError(error);
  refresh();
  return { ok: "Salvat." };
}

/** A club registered at sign-up is real (not a duplicate): clear the review mark. */
export async function confirmClub(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("clubs").update({ needs_review: false }).eq("id", str(fd, "club_id"));
  if (error) return dbError(error);
  refresh();
  return { ok: "Clubul a fost confirmat." };
}

/** A duplicate club: its teams, players and managers move to the existing club, then it is deleted. */
export async function mergeClub(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const into = str(fd, "into_club_id");
  if (!into) return { error: "Alegeți clubul existent." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("merge_clubs", { p_from: str(fd, "club_id"), p_into: into });
  if (error) return dbError(error);
  redirect(`/admin/cluburi/${into}?unit=1`);
}

/** Deletes a club without teams (e.g. a duplicate created at sign-up). */
export async function deleteClub(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createSupabaseServer();
  const clubId = str(fd, "club_id");
  const { count } = await supabase.from("teams").select("id", { count: "exact", head: true }).eq("club_id", clubId);
  if (count) return { error: "Clubul are echipe. Ștergeți sau mutați întâi echipele." };
  const { error } = await supabase.from("clubs").delete().eq("id", clubId);
  if (error) return dbError(error);
  redirect("/admin/cluburi");
}

export async function createTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = str(fd, "name");
  const clubId = str(fd, "club_id");
  const categoryId = str(fd, "category_id");
  const groupId = str(fd, "group_id");
  if (!name || !clubId || !categoryId) return { error: "Completați clubul, categoria și numele echipei." };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from("teams")
    .insert({ name, club_id: clubId, category_id: categoryId })
    .select("id")
    .single();
  if (error) return dbError(error);

  const { data: cat } = await supabase.from("categories").select("scope").eq("id", categoryId).maybeSingle();
  if (groupId && cat?.scope === "regional") {
    const { data: grp } = await supabase.from("group_overview").select("category_id").eq("group_id", groupId).maybeSingle();
    if (grp?.category_id !== categoryId) {
      refresh();
      return { error: `Echipa „${name}” a fost adăugată, dar grupa aleasă este din altă categorie – nu a fost pusă în grupă.` };
    }
    const { error: gErr } = await supabase.from("group_teams").insert({ group_id: groupId, team_id: data.id });
    if (gErr) return dbError(gErr);
  }
  refresh();
  return {
    ok: cat?.scope === "national" ? `Echipa „${name}” a fost adăugată în Campionatul Național.` : `Echipa „${name}” a fost adăugată.`,
  };
}

export async function updateTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const teamId = str(fd, "team_id");
  const name = str(fd, "name");
  const newGroup = str(fd, "group_id");
  const oldGroup = str(fd, "old_group_id");
  if (!name) return { error: "Numele echipei este obligatoriu." };

  const clubId = str(fd, "club_id");
  const oldClubId = str(fd, "old_club_id");
  if (!clubId) return { error: "Alegeți clubul." };

  const supabase = await createSupabaseServer();
  // moving to another club keeps the team itself (groups, games, coaches stay as they are)
  const { error } = await supabase.from("teams").update({ name, club_id: clubId }).eq("id", teamId);
  if (error) return dbError(error);

  if (newGroup !== oldGroup) {
    if (oldGroup) {
      const { error: dErr } = await supabase.from("group_teams").delete().eq("group_id", oldGroup).eq("team_id", teamId);
      if (dErr) return dbError(dErr);
    }
    if (newGroup) {
      const { error: iErr } = await supabase.from("group_teams").insert({ group_id: newGroup, team_id: teamId });
      if (iErr) return dbError(iErr);
    }
  }
  refresh();
  // from a club's page: the team is no longer listed there, so continue on the new club's page
  if (oldClubId && oldClubId !== clubId) redirect(`/admin/cluburi/${clubId}?mutata=${encodeURIComponent(name)}`);
  return { ok: "Echipa a fost salvată." };
}

export async function deleteTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createSupabaseServer();
  const teamId = str(fd, "team_id");
  const [{ count: proposals }, { count: games }] = await Promise.all([
    supabase.from("hosting_proposals").select("id", { count: "exact", head: true }).eq("team_id", teamId),
    supabase
      .from("games")
      .select("id", { count: "exact", head: true })
      .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`),
  ]);
  if (games) return { error: "Echipa are meciuri și nu poate fi ștearsă (istoricul s-ar pierde)." };
  if (proposals) return { error: "Echipa are propuneri de organizare și nu poate fi ștearsă. Mutați-o în altă grupă." };
  const { error } = await supabase.from("teams").delete().eq("id", teamId);
  if (error) return dbError(error);
  refresh();
  return { ok: "Echipa a fost ștearsă." };
}

export async function createGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = str(fd, "name");
  const categoryId = str(fd, "category_id");
  if (!name || !categoryId) return { error: "Alegeți categoria și numele grupei." };
  const supabase = await createSupabaseServer();
  let { data: tournament } = await supabase
    .from("tournaments")
    .select("id")
    .eq("category_id", categoryId)
    .eq("number", 1)
    .maybeSingle();
  if (!tournament) {
    const { data, error } = await supabase
      .from("tournaments")
      .insert({ category_id: categoryId, number: 1, name: "Turneul 1" })
      .select("id")
      .single();
    if (error) return dbError(error);
    tournament = data;
  }
  const { error } = await supabase.from("groups").insert({
    tournament_id: tournament.id,
    name,
    region: region(str(fd, "region")),
    notes: str(fd, "notes") || null,
    sort_order: 99,
  });
  if (error) return dbError(error);
  refresh();
  return { ok: `Grupa „${name}” a fost creată.` };
}

export async function createCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const code = str(fd, "code").toUpperCase();
  const name = str(fd, "name");
  if (!code || !name) return { error: "Completați codul (ex. U16F) și numele categoriei." };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.from("categories").insert({ code, name, sort_order: 50 }).select("id").single();
  if (error) return dbError(error);
  await supabase.from("tournaments").insert({ category_id: data.id, number: 1, name: "Turneul 1" });
  refresh();
  return { ok: `Categoria ${code} a fost creată.` };
}

// ---------------------------------------------------------------------------
// Users (auth admin API needs the secret key -> server only)
// ---------------------------------------------------------------------------
type Role = "master_admin" | "regional_admin" | "user";

/** Reads role / region / official flags from a user form, applying who may set what. */
function readUserFields(fd: FormData, me: Awaited<ReturnType<typeof requireAdmin>>) {
  const roleIn = str(fd, "role");
  const role: Role = me.isMaster && (roleIn === "master_admin" || roleIn === "regional_admin") ? roleIn : "user";
  const isReferee = fd.get("is_referee") === "on";
  const isTableOfficial = fd.get("is_table_official") === "on";
  const regionIn = region(str(fd, "region"));
  // regional admins create people in their own region
  const reg = me.isMaster ? regionIn : (regionIn ?? me.region);
  const canNominate = me.isMaster && fd.get("can_nominate") === "on";
  if (role === "regional_admin" && !reg) return { error: "Alegeți regiunea administratorului regional." };
  if ((isReferee || isTableOfficial) && !reg) return { error: "Alegeți regiunea arbitrului / oficialului." };
  if (canNominate && !reg) return { error: "Alegeți regiunea în care poate face nominalizări." };
  return {
    fields: {
      role,
      region: role === "regional_admin" || isReferee || isTableOfficial || canNominate ? reg : null,
      is_referee: isReferee,
      is_table_official: isTableOfficial,
      city: str(fd, "city") || null,
      table_skills: isTableOfficial ? readSkills(fd) : [],
      // only the master admin changes the delegation (also enforced in the DB)
      ...(me.isMaster ? { can_nominate: canNominate } : {}),
    },
  };
}

export async function inviteUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const email = str(fd, "email").toLowerCase();
  const fullName = str(fd, "full_name");
  if (!email || !fullName) return { error: "Completați emailul și numele." };
  const parsed = readUserFields(fd, me);
  if (parsed.error) return { error: parsed.error };

  const admin = createSupabaseAdmin();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName } });
  if (error) {
    return { error: authEmailError(error) };
  }
  const { error: pErr } = await admin
    .from("profiles")
    .update({ full_name: fullName, phone: str(fd, "phone") || null, ...parsed.fields })
    .eq("id", data.user.id);
  if (pErr) return dbError(pErr);

  const clubId = str(fd, "club_id");
  if (clubId) await admin.from("club_managers").insert({ club_id: clubId, user_id: data.user.id });
  const teamId = str(fd, "team_id");
  if (teamId) await admin.from("team_coaches").insert({ team_id: teamId, user_id: data.user.id });

  redirect(`/admin/utilizatori/${data.user.id}`);
}

export async function resendInvite(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const admin = createSupabaseAdmin();
  const email = str(fd, "email");
  const { data } = await admin.auth.admin.getUserById(str(fd, "user_id"));
  // Invited but never logged in -> re-send invitation; otherwise send password reset.
  const neverSignedIn = !data.user?.last_sign_in_at;
  const { error } = neverSignedIn
    ? await admin.auth.admin.inviteUserByEmail(email)
    : await createSupabaseMailer().auth.resetPasswordForEmail(email);
  if (error) return { error: error.message };
  return { ok: neverSignedIn ? "Invitația a fost retrimisă." : "Emailul de resetare a parolei a fost trimis." };
}

export async function updateUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const userId = str(fd, "user_id");
  const parsed = readUserFields(fd, me);
  if (parsed.error) return { error: parsed.error };
  const fields: Partial<NonNullable<typeof parsed.fields>> = { ...parsed.fields };
  if (!me.isMaster) delete fields.role; // only the master admin changes roles (also enforced in the DB)
  if (userId === me.id && me.isMaster && fields.role !== "master_admin") {
    return { error: "Nu vă puteți retrage singur rolul de administrator principal." };
  }
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from("profiles")
    .update({ full_name: str(fd, "full_name"), phone: str(fd, "phone") || null, ...fields })
    .eq("id", userId)
    .select("id");
  if (error) return dbError(error);
  if (!data?.length) return { error: "Nu aveți drepturi pentru acest utilizator." };
  refresh();
  return { ok: "Utilizatorul a fost salvat." };
}

export async function deleteUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const userId = str(fd, "user_id");
  if (userId === me.id) return { error: "Nu vă puteți șterge propriul cont." };
  const admin = createSupabaseAdmin();
  const { data: target } = await admin.from("profiles").select("role").eq("id", userId).single();
  if (!me.isMaster && target?.role !== "user") return { error: "Doar administratorul principal poate șterge administratori." };
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: error.message };
  redirect("/admin/utilizatori");
}

export async function assignTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const teamId = str(fd, "team_id");
  if (!teamId) return { error: "Alegeți echipa." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("team_coaches").insert({ team_id: teamId, user_id: str(fd, "user_id") });
  if (error) return dbError(error);
  refresh();
  return { ok: "Echipa a fost asociată." };
}

export async function unassignTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("team_coaches")
    .delete()
    .eq("team_id", str(fd, "team_id"))
    .eq("user_id", str(fd, "user_id"));
  if (error) return dbError(error);
  refresh();
  return {};
}

export async function assignClub(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const clubId = str(fd, "club_id");
  if (!clubId) return { error: "Alegeți clubul." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("club_managers").insert({ club_id: clubId, user_id: str(fd, "user_id") });
  if (error) return dbError(error);
  refresh();
  return { ok: "Clubul a fost asociat." };
}

export async function unassignClub(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("club_managers")
    .delete()
    .eq("club_id", str(fd, "club_id"))
    .eq("user_id", str(fd, "user_id"));
  if (error) return dbError(error);
  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Temporary auto-confirmation of hosting proposals (master admin)
// ---------------------------------------------------------------------------
export async function setAutoConfirm(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  if (!me.isMaster) return { error: "Doar administratorul principal poate schimba această setare." };
  const lastDay = str(fd, "last_day");
  const stop = fd.get("stop") === "1";
  let until: string | null = null;
  if (!stop) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastDay)) return { error: "Alegeți ultima zi." };
    // period ends at 00:00 (Bucharest) of the day after the last included day
    const [y, m, d] = lastDay.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
    until = bucharestToISO(next, "00:00");
  }
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("app_settings")
    .update({ auto_confirm_until: until, updated_by: me.id, updated_at: new Date().toISOString() })
    .eq("id", true);
  if (error) return dbError(error);
  refresh();
  return { ok: stop ? "Confirmarea automată a fost oprită." : "Perioada de confirmare automată a fost salvată." };
}

/** Master admin: whether a region nominates officials in the app (off = every official of the region keeps its games). */
export async function setRegionNominations(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  if (!me.isMaster) return { error: "Doar administratorul principal poate schimba această setare." };
  const region = str(fd, "region");
  if (region !== "SR5" && region !== "SR6") return { error: "Regiune necunoscută." };
  const on = fd.get("nominations") === "1";
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("region_settings")
    .update({ nominations: on, updated_at: new Date().toISOString() })
    .eq("region", region);
  if (error) return dbError(error);
  refresh();
  return { ok: on ? `${region}: nominalizările sunt pornite.` : `${region}: fără nominalizări în aplicație.` };
}

/** Master admin: players whose uploaded licence is a picture and who have no FRB eID link yet. */
export async function licencePicturesWithoutEid(): Promise<{ id: string; name: string }[]> {
  const me = await requireAdmin();
  if (!me.isMaster) return [];
  const { data } = await createSupabaseAdmin()
    .from("players")
    .select("id, first_name, last_name, frb_licence_file")
    .is("frb_eid_url", null)
    .not("frb_licence_file", "is", null);
  return (data ?? [])
    .filter((p) => /\.(jpe?g|png|webp)$/i.test(p.frb_licence_file ?? ""))
    .map((p) => ({ id: p.id, name: `${p.last_name} ${p.first_name}` }));
}

/** Master admin: save FRB eID links read from the licence pictures, then read those cards. */
export async function saveEidLinks(pairs: { id: string; url: string }[]): Promise<{ saved: number; read: number }> {
  const me = await requireAdmin();
  if (!me.isMaster) return { saved: 0, read: 0 };
  const admin = createSupabaseAdmin();
  const ok = pairs
    .map((p) => ({ id: p.id, url: normaliseEidUrl(p.url) }))
    .filter((p): p is { id: string; url: string } => !!p.url && /^[0-9a-f-]{36}$/i.test(p.id));
  for (const p of ok) await admin.from("players").update({ frb_eid_url: p.url }).eq("id", p.id).is("frb_eid_url", null);
  const { data: players } = ok.length
    ? await admin
        .from("players")
        .select("id, frb_eid_url, frb_eid, frb_eid_checked_at, frb_licence, medical_valid_until")
        .in(
          "id",
          ok.map((p) => p.id),
        )
    : { data: [] };
  const res = await refreshEid(players ?? [], true);
  return { saved: ok.length, read: [...res.values()].filter((r) => r.card).length };
}
