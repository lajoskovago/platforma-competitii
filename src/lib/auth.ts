import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";
import { APP_HOME } from "@/lib/brand";
import { cityKey } from "@/lib/city";

export type Region = Database["public"]["Enums"]["region"];
export type Role = Database["public"]["Enums"]["user_role"];
export type OrganiserRole = Database["public"]["Enums"]["organiser_role"];
export type OrganiserRoleRow = { id: string; organiser: string; role: OrganiserRole; city: string | null };

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  region: Region | null;
  /** platform owner: every right */
  isMaster: boolean;
  /** organiser admin or competition manager of at least one organiser (not the owner) */
  isRegionalAdmin: boolean;
  /** owner, organiser admin or competition manager */
  isAdmin: boolean;
  /** the user's roles per organiser (SR5, SR6, NAT…); custom championships are not included */
  orgRoles: OrganiserRoleRow[];
  /** custom championships (outside organisers) this user runs: organiser admin or competition manager */
  customOrganisers: string[];
  /** regions where the user is organiser admin or competition manager */
  adminRegions: Region[];
  /** regions where the user nominates (nominations roles) */
  nominationRegions: Region[];
  /** owner or organiser admin: invites and edits accounts, grants roles */
  canManageUsers: boolean;
  /** can see the users list (read-only for regional admins: only the users of their regions) */
  canViewUsers: boolean;
  isReferee: boolean;
  isTableOfficial: boolean;
  isOfficial: boolean;
  /** has a nominations role (referees and/or table officials) */
  canNominate: boolean;
  city: string | null;
  /** table official skills (see TABLE_SKILLS) */
  tableSkills: string[];
  /** clubs this user administers */
  managedClubIds: string[];
  /** clubs whose arena (fan quiz) this user runs: managed clubs + clubs where they do marketing */
  arenaClubIds: string[];
  /** teams this user coaches or manages through a club */
  teamIds: Set<string>;
  /** the subset of teamIds playing in the national championship */
  nationalTeamIds: Set<string>;
  /** false when the user's region does not use nominations in the app (SR6): no nominations,
   *  unavailability or Decont; its officials keep all the region's games */
  regionNominations: boolean;
  /** version of the Terms / Privacy Policy the user accepted (null: never) */
  termsVersion: string | null;
  /** when the user confirmed the club has the parents' agreement for the players it enters */
  clubDataConfirmedAt: string | null;
};

/** Regions and whether they use nominations in the app (cached per request). */
export const getRegionSettings = cache(async (): Promise<Map<Region, boolean>> => {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.from("region_settings").select("region, nominations");
  return new Map((data ?? []).map((r) => [r.region, r.nominations]));
});

/** Whether a game's / user's region uses nominations; mixed or unknown region: yes. */
export async function regionUsesNominations(region: Region | null | undefined) {
  if (!region) return true;
  return (await getRegionSettings()).get(region) ?? true;
}

/** The logged-in user with profile and assignments, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const [{ data: profile }, { data: clubs }, { data: teamIds }, { data: marketing }, { data: roleRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("email, full_name, phone, role, region, is_referee, is_table_official, city, table_skills, terms_version, club_data_confirmed_at")
      .eq("id", auth.user.id)
      .single(),
    supabase.from("club_managers").select("club_id").eq("user_id", auth.user.id),
    supabase.rpc("my_team_ids"),
    supabase.from("club_marketers").select("club_id").eq("user_id", auth.user.id),
    supabase.from("organiser_roles").select("id, organiser, role, city, org:organisers(kind)").eq("user_id", auth.user.id),
  ]);
  // roles in custom championships never count for SR5/SR6/national rights
  const orgRoles: OrganiserRoleRow[] = (roleRows ?? [])
    .filter((r) => r.org?.kind !== "custom")
    .map(({ id, organiser, role, city }) => ({ id, organiser, role, city }));
  const customOrganisers = [
    ...new Set(
      (roleRows ?? [])
        .filter((r) => r.org?.kind === "custom" && (r.role === "organiser_admin" || r.role === "competition_manager"))
        .map((r) => r.organiser),
    ),
  ];
  const isRegion = (o: string): o is Region => o === "SR5" || o === "SR6";
  const regionsWith = (roles: OrganiserRole[]) => [
    ...new Set(orgRoles.filter((r) => roles.includes(r.role) && isRegion(r.organiser)).map((r) => r.organiser as Region)),
  ];
  const adminRegions = regionsWith(["organiser_admin", "competition_manager"]);
  const nominationRegions = regionsWith(["nominations_referees", "nominations_table"]);
  const anyAdminRole = orgRoles.some((r) => r.role === "organiser_admin" || r.role === "competition_manager");

  const ids = (teamIds as unknown as string[] | null) ?? [];
  const { data: national } = ids.length
    ? await supabase.from("teams").select("id, category:categories!inner(scope)").in("id", ids).eq("category.scope", "national")
    : { data: [] };

  const role: Role = profile?.role ?? "user";
  const isMaster = role === "master_admin";
  const region = profile?.region ?? adminRegions[0] ?? nominationRegions[0] ?? null;
  const regionNominations = await regionUsesNominations(region);
  const isReferee = !!profile?.is_referee;
  const isTableOfficial = !!profile?.is_table_official;
  return {
    id: auth.user.id,
    email: profile?.email ?? auth.user.email ?? "",
    fullName: profile?.full_name ?? "",
    phone: profile?.phone ?? null,
    role,
    region,
    isMaster,
    isRegionalAdmin: !isMaster && anyAdminRole,
    isAdmin: isMaster || anyAdminRole,
    orgRoles,
    customOrganisers,
    adminRegions,
    nominationRegions,
    canManageUsers: isMaster || orgRoles.some((r) => r.role === "organiser_admin"),
    canViewUsers: isMaster || orgRoles.some((r) => r.role === "organiser_admin") || adminRegions.length > 0,
    isReferee,
    isTableOfficial,
    isOfficial: isReferee || isTableOfficial,
    canNominate: nominationRegions.length > 0,
    city: profile?.city ?? null,
    tableSkills: profile?.table_skills ?? [],
    managedClubIds: (clubs ?? []).map((c) => c.club_id),
    arenaClubIds: [...new Set([...(clubs ?? []), ...(marketing ?? [])].map((c) => c.club_id))],
    teamIds: new Set(ids),
    nationalTeamIds: new Set((national ?? []).map((t) => t.id)),
    regionNominations,
    termsVersion: profile?.terms_version ?? null,
    clubDataConfirmedAt: profile?.club_data_confirmed_at ?? null,
  };
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Owner, organiser admin or competition manager */
export async function requireAdmin() {
  const user = await requireUser();
  if (!user.isAdmin) redirect(APP_HOME);
  return user;
}

/** Owner or organiser admin: account management and roles */
export async function requireUserManager() {
  const user = await requireUser();
  if (!user.canManageUsers) redirect(APP_HOME);
  return user;
}

export async function requireUserViewer() {
  const user = await requireUser();
  if (!user.canViewUsers) redirect(APP_HOME);
  return user;
}

export async function requireMaster() {
  const user = await requireUser();
  if (!user.isMaster) redirect(APP_HOME);
  return user;
}

/** Mirrors public.can_admin_region(): null region = mixed group, any region's managers. */
export function canAdminRegion(user: CurrentUser, region: Region | null | undefined) {
  if (user.isMaster) return true;
  return region == null ? user.adminRegions.length > 0 : user.adminRegions.includes(region);
}

const isOrgAdmin = (user: CurrentUser, region: Region | null | undefined) =>
  user.orgRoles.some((r) => r.role === "organiser_admin" && (region == null || r.organiser === region));

/** Mirrors public.can_nominate_region(): owner, organiser admin, or a nominations role in the region. */
export function canNominateRegion(user: CurrentUser, region: Region | null | undefined) {
  if (user.isMaster || isOrgAdmin(user, region)) return true;
  return region == null ? user.nominationRegions.length > 0 : user.nominationRegions.includes(region);
}

/** Mirrors public.can_nominate_position(): which kinds this user may nominate for a game. */
export function nominationKinds(user: CurrentUser, region: Region | null | undefined, city: string | null | undefined) {
  if (user.isMaster || isOrgAdmin(user, region)) return { referees: true, table: true };
  const here = user.orgRoles.filter((r) => region == null || r.organiser === region);
  return {
    referees: here.some((r) => r.role === "nominations_referees"),
    table: here.some((r) => r.role === "nominations_table" && (!r.city || cityKey(r.city) === cityKey(city))),
  };
}

/** Has a "Transmisiuni video" role anywhere (sees the games list to add stream links). */
export function hasStreamRole(user: CurrentUser) {
  return user.orgRoles.some((r) => r.role === "stream_editor");
}

/** Mirrors public.can_stream_game(): a "Transmisiuni video" role for this region (and city, if set). */
export function canStreamGame(user: CurrentUser, region: Region | null | undefined, city: string | null | undefined) {
  return user.orgRoles.some(
    (r) =>
      r.role === "stream_editor" && (region == null || r.organiser === region) && (!r.city || cityKey(r.city) === cityKey(city)),
  );
}

/** Publishes news: owner, organiser admins, competition managers, news editors. */
export function canEditNews(user: CurrentUser) {
  return (
    user.isMaster ||
    user.orgRoles.some((r) => r.role === "organiser_admin" || r.role === "competition_manager" || r.role === "news_editor")
  );
}

export async function requireNewsEditor() {
  const user = await requireUser();
  if (!canEditNews(user)) redirect(APP_HOME);
  return user;
}

/** Anyone who nominates somewhere (admins, delegates). */
export function isNominator(user: CurrentUser) {
  return user.isMaster || ((isOrgAdmin(user, null) || user.canNominate) && user.regionNominations);
}

/**
 * Acting for a team (volunteer to organise, answer proposals, edit own proposal):
 * only as its coach or club admin. Admins choose the organiser instead
 * (confirm a proposal / assign a team), see canAdminRegion().
 */
export function canActForTeam(user: CurrentUser, team: { id: string } | null | undefined) {
  return !!team && user.teamIds.has(team.id);
}

export const ROLE_LABEL: Record<Role, string> = {
  master_admin: "Proprietarul platformei",
  regional_admin: "Administrator regional",
  user: "Utilizator",
};
