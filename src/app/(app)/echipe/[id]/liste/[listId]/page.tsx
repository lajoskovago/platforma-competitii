import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { RosterEditor } from "@/app/(app)/meci/[id]/jucatori/[teamId]/roster-editor";
import { Card, PageTitle, SectionTitle, buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatDay } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";
import { deleteTeamList, saveTeamListRoster, updateTeamListDetails } from "../../../liste-actions";
import { ListFields } from "../list-fields";
import { loadListTeam, pickablePlayers, teamCaption } from "../load";

export default async function TeamListPage({ params }: PageProps<"/echipe/[id]/liste/[listId]">) {
  const { id, listId } = await params;
  await requireUser();
  const { team, canEdit } = await loadListTeam(id);
  if (!canEdit) notFound();
  const supabase = await createSupabaseServer();
  const { data: l } = await supabase
    .from("team_lists")
    .select("*, team_list_players(player_id, jersey_number, is_captain)")
    .eq("id", listId)
    .eq("team_id", id)
    .maybeSingle();
  if (!l) notFound();

  const onList = new Map(l.team_list_players.map((r) => [r.player_id, r]));
  const players = await pickablePlayers(
    team.club_id,
    id,
    new Set(onList.keys()),
    new Date(`${l.game_date}T12:00:00`),
    team.category?.scope === "national",
  );

  return (
    <>
      <PageTitle back={`/echipe/${id}/liste`} sub={`${teamCaption(team)} · ${formatDay(l.game_date)}`}>
        vs {l.opponent}
      </PageTitle>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <a href={`/echipe/${id}/liste/${listId}/pdf`} className={buttonClass("primary", true)}>
          Descarcă lista (PDF)
        </a>
        <a href={`/echipe/${id}/liste/${listId}/legitimatii`} className={buttonClass("secondary", true)}>
          🪪 Legitimațiile
        </a>
      </div>

      <SectionTitle>Jucătorii ({onList.size} / 12)</SectionTitle>
      {players.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">Clubul nu are încă jucători. Adăugați-i din meniul Jucători.</p>
        </Card>
      ) : (
        <RosterEditor
          key={l.updated_at}
          action={saveTeamListRoster}
          hidden={{ list_id: listId }}
          withStarters={false}
          players={players}
          picked={[...onList.keys()]}
          numbers={Object.fromEntries(l.team_list_players.map((r) => [r.player_id, r.jersey_number]))}
          captain={l.team_list_players.find((r) => r.is_captain)?.player_id ?? ""}
          starters={[]}
          headCoach={l.head_coach ?? ""}
          assistantCoach={l.assistant_coach ?? ""}
        />
      )}

      <SectionTitle>Detaliile meciului</SectionTitle>
      <Card>
        <ActionForm action={updateTeamListDetails}>
          <input type="hidden" name="list_id" value={listId} />
          <ListFields l={l} />
          <SubmitButton variant="secondary">Salvează detaliile</SubmitButton>
        </ActionForm>
      </Card>

      <div className="mt-6">
        <ActionForm action={deleteTeamList} confirm={`Ștergeți lista pentru meciul cu ${l.opponent}?`}>
          <input type="hidden" name="list_id" value={listId} />
          <input type="hidden" name="team_id" value={id} />
          <SubmitButton variant="danger">Șterge lista</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
