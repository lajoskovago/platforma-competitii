import "server-only";
import type { Region } from "@/lib/auth";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export type ClubAccess = {
  user: CurrentUser;
  club: { id: string; name: string; slug: string; region: Region | null };
  /** edits the page (about, cover, recruitment, albums, sponsors) and every post */
  canEdit: boolean;
  /** teams of this club the user may post about; coaches only post about their own teams */
  postTeamIds: string[];
  /** can hide posts (owner, organiser admins and competition managers of the club's region) */
  canModerate: boolean;
};

/** Who may do what on a club page. Club managers and Marketing edit it; coaches post about their teams. */
export async function clubAccess(clubId: string): Promise<ClubAccess | null> {
  if (!/^[0-9a-f-]{36}$/i.test(clubId)) return null;
  const user = await requireUser();
  const admin = createSupabaseAdmin();
  const [{ data: club }, { data: teams }] = await Promise.all([
    admin.from("clubs").select("id, name, slug, region").eq("id", clubId).maybeSingle(),
    admin.from("teams").select("id").eq("club_id", clubId),
  ]);
  if (!club) return null;
  const canEdit = user.isMaster || user.arenaClubIds.includes(clubId);
  const clubTeams = (teams ?? []).map((t) => t.id);
  const postTeamIds = canEdit ? clubTeams : clubTeams.filter((t) => user.teamIds.has(t));
  const canModerate = user.isMaster || (club.region != null && user.adminRegions.includes(club.region));
  return { user, club, canEdit, postTeamIds, canModerate };
}

/** Clubs whose page this user can open in the app (edit, or post as a coach). */
export async function myClubPages(user: CurrentUser) {
  const admin = createSupabaseAdmin();
  const coached = [...user.teamIds];
  const { data: coachClubs } = coached.length
    ? await admin.from("teams").select("club_id").in("id", coached)
    : { data: [] as { club_id: string }[] };
  const ids = [...new Set([...user.arenaClubIds, ...(coachClubs ?? []).map((t) => t.club_id)])];
  if (!ids.length) return [];
  const { data } = await admin.from("clubs").select("id, name, city, slug, logo_path").in("id", ids).order("name");
  return (data ?? []).map((c) => ({ ...c, canEdit: user.isMaster || user.arenaClubIds.includes(c.id) }));
}
