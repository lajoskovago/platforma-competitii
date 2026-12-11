import { getCurrentUser } from "@/lib/auth";
import { formatDate, isoToBucharest } from "@/lib/format";
import { pdfResponse, slug } from "@/lib/pdf";
import { categoryGender, nationalSeason, renderRosterPdf, rosterPdfPlayers } from "@/lib/roster-pdf";
import { createSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** A saved list (game not on the platform) as the FRB form L-12. Only the team's coaches, club managers and admins see it. */
export async function GET(_req: Request, ctx: RouteContext<"/echipe/[id]/liste/[listId]/pdf">) {
  const { id, listId } = await ctx.params;
  if (!(await getCurrentUser())) return new Response("Neautorizat", { status: 401 });
  const supabase = await createSupabaseServer();
  const { data: l } = await supabase
    .from("team_lists")
    .select(
      "*, team:teams(name, category:categories(code)), team_list_players(jersey_number, player:players(first_name, last_name))",
    )
    .eq("id", listId)
    .eq("team_id", id)
    .maybeSingle();
  if (!l || !l.team) return new Response("Lista nu există sau nu aveți acces la ea", { status: 404 });

  const now = isoToBucharest(new Date().toISOString());
  const pdf = await renderRosterPdf({
    team: l.team.name,
    competition: l.competition ?? nationalSeason(l.game_date),
    gender: categoryGender(l.team.category?.code),
    opponent: l.opponent,
    date: formatDate(l.game_date),
    time: l.game_time?.slice(0, 5) ?? "",
    place: l.place ?? "",
    players: rosterPdfPlayers(l.team_list_players),
    headCoach: l.head_coach ?? "",
    assistantCoach: l.assistant_coach ?? "",
    generatedAt: `${formatDate(now.date)} ${now.time}`,
  });
  return pdfResponse(pdf, `lista-${slug(l.team.name)}-vs-${slug(l.opponent)}-${l.game_date}.pdf`);
}
