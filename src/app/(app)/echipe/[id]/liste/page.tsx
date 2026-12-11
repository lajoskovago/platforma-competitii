import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Empty, PageTitle, SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatDay } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createTeamList } from "../../liste-actions";
import { ListFields } from "./list-fields";
import { loadListTeam, teamCaption } from "./load";

/** A team's player lists for games that are not on the platform (national tournaments, games abroad, friendlies). */
export default async function TeamListsPage({ params }: PageProps<"/echipe/[id]/liste">) {
  const { id } = await params;
  await requireUser();
  const { team, canEdit } = await loadListTeam(id);
  if (!canEdit) {
    return (
      <>
        <PageTitle back="/echipe" sub={teamCaption(team)}>
          Liste de joc
        </PageTitle>
        <Empty>Doar antrenorii și managerii clubului pot face listele acestei echipe.</Empty>
      </>
    );
  }
  const supabase = await createSupabaseServer();
  const { data: lists } = await supabase
    .from("team_lists")
    .select("id, opponent, competition, game_date, game_time, place, team_list_players(player_id)")
    .eq("team_id", id)
    .order("game_date", { ascending: false })
    .order("created_at", { ascending: false });

  return (
    <>
      <PageTitle back="/echipe" sub={`${teamCaption(team)} · ${team.club?.name ?? ""}`}>
        Liste de joc
      </PageTitle>
      <p className="mb-3 text-sm text-slate-600">
        Pentru meciurile care nu sunt în platformă (turnee naționale, meciuri în deplasare, amicale): alegeți cei 12
        jucători și descărcați lista în PDF. Pentru meciurile din platformă, lista se face din pagina meciului.
      </p>

      <SectionTitle>Listă nouă</SectionTitle>
      <Card>
        <ActionForm action={createTeamList}>
          <input type="hidden" name="team_id" value={id} />
          <ListFields />
          {!!lists?.length && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="copy" defaultChecked className="size-4 accent-orange-600" />
              Copiază jucătorii, numerele și antrenorii din ultima listă
            </label>
          )}
          <SubmitButton>Creează lista</SubmitButton>
        </ActionForm>
      </Card>

      <SectionTitle>Listele echipei</SectionTitle>
      {!lists?.length ? (
        <Empty>Nicio listă încă.</Empty>
      ) : (
        <div className="space-y-2">
          {lists.map((l) => (
            <Link
              key={l.id}
              href={`/echipe/${id}/liste/${l.id}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 active:bg-slate-50"
            >
              <span className="min-w-0">
                <span className="block font-semibold">vs {l.opponent}</span>
                <span className="block truncate text-sm text-slate-500">
                  {formatDay(l.game_date)}
                  {l.game_time ? ` · ${l.game_time.slice(0, 5)}` : ""}
                  {l.competition ? ` · ${l.competition}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-sm text-slate-500">{l.team_list_players.length} / 12 ›</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
