import { getCurrentUser } from "@/lib/auth";
import { COMPETITION_LABEL, formatDate, isoToBucharest } from "@/lib/format";
import { pdfResponse, slug } from "@/lib/pdf";
import { sideName } from "@/lib/queries";
import { categoryGender, nationalSeason, renderRosterPdf, rosterPdfPlayers } from "@/lib/roster-pdf";
import { createSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * A team's list for a game on the platform, as the FRB form L-12.
 * For the team's coaches and club managers, the game's officials and admins.
 */
export async function GET(_req: Request, ctx: RouteContext<"/meci/[id]/jucatori/[teamId]/pdf">) {
  const { id, teamId } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("Neautorizat", { status: 401 });
  const supabase = await createSupabaseServer();
  const { data: official } = await supabase.rpc("is_game_official", { p_game_id: id });
  if (!user.isAdmin && !official && !user.teamIds.has(teamId)) {
    return new Response("Nu aveți acces la lista acestei echipe", { status: 403 });
  }

  const [{ data: g }, { data: rows }, { data: staff }] = await Promise.all([
    supabase
      .from("games")
      .select(
        "starts_at, label, competition, home_team_id, away_team_id, home_label, away_label, home_external, away_external, category:categories(code), gym:gyms(name, city), home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("game_rosters")
      .select("jersey_number, player:players(first_name, last_name)")
      .eq("game_id", id)
      .eq("team_id", teamId),
    supabase.from("game_team_staff").select("head_coach, assistant_coach").eq("game_id", id).eq("team_id", teamId).maybeSingle(),
  ]);
  if (!g) return new Response("Meciul nu există", { status: 404 });
  const ours = g.home_team_id === teamId ? "home" : g.away_team_id === teamId ? "away" : null;
  if (!ours) return new Response("Echipa nu joacă în acest meci", { status: 404 });
  const team = ours === "home" ? g.home : g.away;
  const theirs = ours === "home" ? "away" : "home";

  const when = isoToBucharest(g.starts_at);
  const now = isoToBucharest(new Date().toISOString());
  const opponent = sideName(g, theirs, theirs === "home" ? g.home : g.away);
  const pdf = await renderRosterPdf({
    team: team?.name ?? "",
    competition:
      g.competition === "national"
        ? [nationalSeason(when.date), g.label].filter(Boolean).join(" · ")
        : [COMPETITION_LABEL[g.competition].long, g.label].filter(Boolean).join(" · "),
    gender: categoryGender(g.category?.code),
    opponent,
    date: formatDate(when.date),
    time: when.time,
    place: g.gym ? `${g.gym.name}, ${g.gym.city}` : "",
    players: rosterPdfPlayers(rows ?? []),
    headCoach: staff?.head_coach ?? "",
    assistantCoach: staff?.assistant_coach ?? "",
    generatedAt: `${formatDate(now.date)} ${now.time}`,
  });
  return pdfResponse(pdf, `lista-${slug(team?.name ?? "echipa")}-vs-${slug(opponent)}-${when.date}.pdf`);
}
