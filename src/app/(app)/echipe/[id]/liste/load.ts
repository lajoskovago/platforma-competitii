import "server-only";
import { notFound } from "next/navigation";
import type { RosterPlayer } from "@/app/(app)/meci/[id]/jucatori/[teamId]/roster-editor";
import { frbLicenceStatus, fullName, medicalStatus } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";

/** A team and whether the current user keeps its lists (its coaches, club managers, admins). */
export async function loadListTeam(teamId: string) {
  const supabase = await createSupabaseServer();
  const [{ data: team }, { data: canEdit }] = await Promise.all([
    supabase
      .from("teams")
      .select("id, name, club_id, club:clubs(name), category:categories(name, scope)")
      .eq("id", teamId)
      .maybeSingle(),
    supabase.rpc("can_edit_team_list", { p_team_id: teamId }),
  ]);
  if (!team) notFound();
  return { team, canEdit: !!canEdit };
}

export function teamCaption(team: { name: string; category: { name: string; scope: string } | null }) {
  const cat = team.category ? `${team.category.scope === "national" ? "Național" : "Regional"} ${team.category.name}` : "";
  return [team.name, cat].filter(Boolean).join(" · ");
}

/** The club's players for the picker: the team's own first, medical clearance checked on the game day. */
export async function pickablePlayers(
  clubId: string,
  teamId: string,
  picked: Set<string>,
  gameDay: Date,
  checkFrb: boolean,
): Promise<RosterPlayer[]> {
  const supabase = await createSupabaseServer();
  const { data: players } = await supabase
    .from("players")
    .select(
      "id, licence, frb_licence, frb_licence_file, frb_licence_valid_until, first_name, last_name, birth_date, jersey_number, medical_valid_until, player_teams(team_id)",
    )
    .eq("club_id", clubId)
    .order("last_name")
    .order("first_name");
  return (players ?? [])
    .map((p) => ({
      id: p.id,
      name: fullName(p),
      licence: p.frb_licence ? `FRB ${p.frb_licence}` : (p.licence ?? "fără licență"),
      birthYear: p.birth_date?.slice(0, 4) ?? "an necunoscut",
      defaultNumber: p.jersey_number ?? "",
      medical: medicalStatus(p.medical_valid_until, gameDay),
      frb: checkFrb ? frbLicenceStatus(p, gameDay) : undefined,
      inTeam: p.player_teams.some((t) => t.team_id === teamId) || picked.has(p.id),
    }))
    .sort((a, b) => Number(b.inTeam) - Number(a.inTeam));
}
