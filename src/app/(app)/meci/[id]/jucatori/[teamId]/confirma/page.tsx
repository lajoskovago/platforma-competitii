import { notFound, redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { SIGNED_LIST_COMPETITIONS } from "@/components/today-games";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { sideName } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";
import { RosterSummary } from "../roster-summary";
import { RosterSignForm } from "./sign-form";

/** The coach checks the saved list one last time and signs it; then it is locked for the coaches. */
export default async function ConfirmRosterPage({ params }: PageProps<"/meci/[id]/jucatori/[teamId]/confirma">) {
  const { id, teamId } = await params;
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { data: g } = await supabase
    .from("games")
    .select(
      "id, starts_at, competition, scoresheet_started_at, home_team_id, away_team_id, home_label, away_label, home_external, away_external, home:teams!games_home_team_id_fkey(id, name), away:teams!games_away_team_id_fkey(id, name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!g) notFound();
  const team = g.home?.id === teamId ? g.home : g.away?.id === teamId ? g.away : null;
  if (!team) notFound();
  const back = `/meci/${id}/jucatori/${teamId}`;
  if (!user.teamIds.has(teamId) || g.scoresheet_started_at || !(SIGNED_LIST_COMPETITIONS as readonly string[]).includes(g.competition)) redirect(back);

  const [{ data: rows }, { data: staff }, { data: signed }] = await Promise.all([
    supabase.from("game_rosters").select("jersey_number, is_captain, is_starter, player:players(first_name, last_name)").eq("game_id", id).eq("team_id", teamId),
    supabase.from("game_team_staff").select("head_coach, assistant_coach").eq("game_id", id).eq("team_id", teamId).maybeSingle(),
    supabase.rpc("roster_signed", { p_game_id: id, p_team_id: teamId }),
  ]);
  if (signed) redirect(back);
  const list = rows ?? [];
  const starters = list.filter((r) => r.is_starter).length;
  if (!list.length || starters !== 5) redirect(back);

  return (
    <>
      <PageTitle back={back} sub={`${sideName(g, "home", g.home)} – ${sideName(g, "away", g.away)} · ${formatDateTime(g.starts_at)}`}>
        Confirmă lista {team.name}
      </PageTitle>
      <p className="mb-3 text-sm text-slate-600">
        Verificați jucătorii, numerele, căpitanul și cei 5 de start. Prin semnătură confirmați lista pentru foaia de joc.
      </p>
      <RosterSummary rows={list} headCoach={staff?.head_coach ?? null} assistantCoach={staff?.assistant_coach ?? null} />
      <Card className="mt-4">
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          După semnare nu mai puteți modifica lista. Dacă observați o greșeală, o pot corecta oficialii de masă sau
          arbitrii; după corectare semnați din nou.
        </p>
        <RosterSignForm gameId={id} teamId={teamId} />
      </Card>
    </>
  );
}
