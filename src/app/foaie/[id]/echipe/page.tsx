import type { Metadata } from "next";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadSheet } from "../../load";
import { TeamEditor, type ClubPlayer } from "./team-editor";

export const metadata: Metadata = { title: "Echipele pe foaia de joc" };

export default async function SheetTeamsPage({ params }: PageProps<"/foaie/[id]/echipe">) {
  const { id } = await params;
  const data = await loadSheet(id);

  // real game: the clubs' players who are not on the sheet yet, to add them without retyping
  const club: Record<"home" | "away", ClubPlayer[]> = { home: [], away: [] };
  if (data.sheet.game_id) {
    const supabase = await createSupabaseServer();
    const { data: g } = await supabase
      .from("games")
      .select("home:teams!games_home_team_id_fkey(id, club_id), away:teams!games_away_team_id_fkey(id, club_id)")
      .eq("id", data.sheet.game_id)
      .maybeSingle();
    for (const side of ["home", "away"] as const) {
      const team = g?.[side];
      if (!team) continue;
      const { data: players } = await supabase
        .from("players")
        .select("id, first_name, last_name, jersey_number, player_teams(team_id)")
        .eq("club_id", team.club_id)
        .order("last_name");
      club[side] = (players ?? []).map((p) => ({
        id: p.id,
        name: `${p.last_name} ${p.first_name}`,
        jersey: p.jersey_number ?? "",
        inTeam: p.player_teams.some((t) => t.team_id === team.id),
      }));
    }
  }

  return <TeamEditor initial={data} club={club} />;
}
