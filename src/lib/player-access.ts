import type { CurrentUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";

export type ClubTeam = {
  id: string;
  name: string;
  category: { code: string; name: string; scope: string; sort_order: number } | null;
};

/** Clubs whose players this user keeps: all for admins, else as club manager or coach. */
export async function playerClubs(user: CurrentUser) {
  const supabase = await createSupabaseServer();
  if (user.isAdmin) {
    const { data } = await supabase.from("clubs").select("id, name, city").order("name");
    return data ?? [];
  }
  const { data: ids } = await supabase.rpc("my_club_ids");
  const list = (ids as unknown as string[] | null) ?? [];
  if (!list.length) return [];
  const { data } = await supabase.from("clubs").select("id, name, city").in("id", list).order("name");
  return data ?? [];
}

export async function clubTeams(clubId: string): Promise<ClubTeam[]> {
  const supabase = await createSupabaseServer();
  const { data } = await supabase
    .from("teams")
    .select("id, name, category:categories(code, name, scope, sort_order)")
    .eq("club_id", clubId);
  return [...(data ?? [])].sort(
    (a, b) => (a.category?.sort_order ?? 0) - (b.category?.sort_order ?? 0) || a.name.localeCompare(b.name, "ro"),
  );
}

export function teamLabel(t: ClubTeam) {
  const nat = t.category?.scope === "national" ? " (Național)" : "";
  return `${t.category?.code ?? ""}${nat} ${t.name}`.trim();
}

/** Teams this user may assign players to: all of the club for admins / club managers, else own teams. */
export function assignableTeams(user: CurrentUser, clubId: string, teams: ClubTeam[]) {
  if (user.isAdmin || user.managedClubIds.includes(clubId)) return teams;
  return teams.filter((t) => user.teamIds.has(t.id));
}
