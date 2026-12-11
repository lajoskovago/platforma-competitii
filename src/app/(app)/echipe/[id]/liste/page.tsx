import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Empty, PageTitle, SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatDateTime, upcomingCutoff } from "@/lib/format";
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
  // the team's games that are on the platform: their list is made on the game (officials see it there)
  const since = new Date(upcomingCutoff()).toISOString();
  const { data: games } = await supabase
    .from("games")
    .select("id, starts_at, label, home_team_id, away_team_id, home_external, away_external, home_label, away_label, home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name), game_rosters(team_id)")
    .or(`home_team_id.eq.${id},away_team_id.eq.${id}`)
    .eq("status", "scheduled")
    .gte("starts_at", since)
    .order("starts_at")
    .limit(10);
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

      {!!games?.length && (
        <>
          <SectionTitle>Meciuri din platformă</SectionTitle>
          <p className="mb-2 text-sm text-slate-600">
            Pentru aceste meciuri faceți lista din meci: arbitrii și oficialii de masă nominalizați o văd, împreună cu
            legitimațiile jucătorilor.
          </p>
          <div className="mb-2 space-y-2">
            {games.map((gm) => {
              const home = gm.home_team_id === id;
              const opponent = home
                ? (gm.away?.name ?? gm.away_external ?? gm.away_label ?? "—")
                : (gm.home?.name ?? gm.home_external ?? gm.home_label ?? "—");
              const picked = gm.game_rosters.filter((r) => r.team_id === id).length;
              return (
                <Link
                  key={gm.id}
                  href={`/meci/${gm.id}/jucatori/${id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 p-3 active:bg-brand-100"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">vs {opponent}</span>
                    <span className="block truncate text-sm text-slate-600">
                      {formatDateTime(gm.starts_at)}
                      {gm.label ? ` · ${gm.label}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-brand-700">
                    {picked ? `${picked} / 12 ›` : "Alege jucătorii ›"}
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <SectionTitle>Listă nouă (meci care nu e în platformă)</SectionTitle>
      <Card>
        <ActionForm action={createTeamList}>
          <input type="hidden" name="team_id" value={id} />
          <ListFields />
          {!!lists?.length && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="copy" defaultChecked className="size-4 accent-brand-600" />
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
