import { notFound } from "next/navigation";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { rosterQuickAdd } from "../../../../../foaie/actions";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { fullName, medicalStatus } from "@/lib/players";
import { getNames, sideName } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";
import { RosterEditor, type RosterPlayer } from "./roster-editor";

export default async function RosterPage({ params }: PageProps<"/meci/[id]/jucatori/[teamId]">) {
  const { id, teamId } = await params;
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data: g } = await supabase
    .from("games")
    .select(
      "id, starts_at, scoresheet_started_at, home_team_id, away_team_id, home_label, away_label, home_external, away_external, home:teams!games_home_team_id_fkey(id, name, club_id), away:teams!games_away_team_id_fkey(id, name, club_id)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!g) notFound();
  const team = g.home?.id === teamId ? g.home : g.away?.id === teamId ? g.away : null;
  if (!team) notFound();

  const { data: sheet } = await supabase.from("scoresheets").select("id").eq("game_id", id).maybeSingle();
  const [{ data: canEdit }, { data: players }, { data: roster }, { data: staff }, { data: coaches }] = await Promise.all([
    supabase.rpc("can_edit_roster", { p_game_id: id, p_team_id: teamId }),
    supabase
      .from("players")
      .select("id, licence, first_name, last_name, birth_date, jersey_number, medical_valid_until, player_teams(team_id)")
      .eq("club_id", team.club_id)
      .order("last_name")
      .order("first_name"),
    supabase.from("game_rosters").select("player_id, jersey_number, is_captain, is_starter").eq("game_id", id).eq("team_id", teamId),
    supabase.from("game_team_staff").select("head_coach, assistant_coach").eq("game_id", id).eq("team_id", teamId).maybeSingle(),
    supabase.from("team_coaches").select("user_id").eq("team_id", teamId),
  ]);

  const title = `${sideName(g, "home", g.home)} – ${sideName(g, "away", g.away)}`;
  if (sheet) {
    return (
      <>
        <PageTitle back={`/meci/${id}`} sub={title}>
          Jucătorii {team.name}
        </PageTitle>
        <Card>
          <p className="text-sm text-slate-600">
            Foaia de joc a fost deschisă: jucătorii se modifică acum pe foaie, de arbitri și oficialii de masă.
          </p>
          {canEdit && (
            <Link href={`/foaie/${sheet.id}/echipe`} className="mt-2 inline-block text-sm font-semibold text-orange-700 underline">
              Echipele pe foaia de joc ›
            </Link>
          )}
        </Card>
      </>
    );
  }
  if (!canEdit) {
    return (
      <>
        <PageTitle back={`/meci/${id}`} sub={title}>
          Jucătorii {team.name}
        </PageTitle>
        <Card>
          <p className="text-sm text-slate-600">
            {g.scoresheet_started_at
              ? "Meciul a început: lista poate fi modificată doar de arbitri și oficialii de masă."
              : "Nu puteți modifica lista acestei echipe."}
          </p>
        </Card>
      </>
    );
  }

  const gameDay = new Date(g.starts_at);
  const onRoster = new Map((roster ?? []).map((r) => [r.player_id, r]));
  const list: RosterPlayer[] = (players ?? [])
    .map((p) => ({
      id: p.id,
      name: fullName(p),
      licence: p.licence ?? "fără licență",
      birthYear: p.birth_date?.slice(0, 4) ?? "an necunoscut",
      defaultNumber: p.jersey_number ?? "",
      medical: medicalStatus(p.medical_valid_until, gameDay),
      inTeam: p.player_teams.some((t) => t.team_id === teamId) || onRoster.has(p.id),
    }))
    .sort((a, b) => Number(b.inTeam) - Number(a.inTeam));

  let headCoach = staff?.head_coach ?? "";
  if (!staff && coaches?.length) {
    const names = await getNames(coaches.map((c) => c.user_id));
    headCoach = names.get(coaches[0].user_id) ?? "";
  }

  return (
    <>
      <PageTitle back={`/meci/${id}`} sub={`${title} · ${formatDateTime(g.starts_at)}`}>
        Jucătorii {team.name}
      </PageTitle>
      {g.scoresheet_started_at && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Meciul a început. Modificați lista doar dacă este o greșeală pe foaia de joc.
        </p>
      )}
      {list.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">Clubul nu are încă jucători. Adăugați-i din meniul Jucători.</p>
        </Card>
      ) : (
        <RosterEditor
          key={[...onRoster.keys()].join()}
          gameId={id}
          teamId={teamId}
          players={list}
          picked={[...onRoster.keys()]}
          numbers={Object.fromEntries((roster ?? []).map((r) => [r.player_id, r.jersey_number]))}
          captain={(roster ?? []).find((r) => r.is_captain)?.player_id ?? ""}
          starters={(roster ?? []).filter((r) => r.is_starter).map((r) => r.player_id)}
          headCoach={headCoach}
          assistantCoach={staff?.assistant_coach ?? ""}
        />
      )}

      <SectionTitle>Jucător care nu este în lista clubului</SectionTitle>
      <Card>
        <ActionForm action={rosterQuickAdd} resetOnSuccess>
          <input type="hidden" name="game_id" value={id} />
          <input type="hidden" name="team_id" value={teamId} />
          <div className="grid grid-cols-[5rem_1fr] gap-3">
            <Field label="Nr.">
              <input name="jersey_number" required inputMode="numeric" pattern="00|[0-9]|[1-9][0-9]" maxLength={2} className={`${inputClass} text-center`} />
            </Field>
            <Field label="Nume">
              <input name="last_name" required autoComplete="off" className={inputClass} />
            </Field>
          </div>
          <Field label="Prenume">
            <input name="first_name" required autoComplete="off" className={inputClass} />
          </Field>
          <p className="text-xs text-slate-500">
            Se adaugă direct pe lista acestui meci și în lista clubului, fără data nașterii (se completează ulterior).
            Salvați întâi lista de mai sus, dacă ați făcut modificări.
          </p>
          <SubmitButton variant="secondary">+ Adaugă pe listă</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
