import { notFound } from "next/navigation";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import {
  Card,
  Field,
  LinkButton,
  PageTitle,
  SectionTitle,
  inputClass,
} from "@/components/ui";
import { SIGNED_LIST_COMPETITIONS } from "@/components/today-games";
import { rosterQuickAdd } from "../../../../../foaie/actions";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { getNames, sideName } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";
import { saveRoster } from "../../../roster-actions";
import { pickablePlayers } from "../../../../echipe/[id]/liste/load";
import { RosterEditor } from "./roster-editor";
import { RosterSummary } from "./roster-summary";

export default async function RosterPage({
  params,
  searchParams,
}: PageProps<"/meci/[id]/jucatori/[teamId]">) {
  const { id, teamId } = await params;
  const justSigned = (await searchParams).semnat === "1";
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { data: g } = await supabase
    .from("games")
    .select(
      "id, starts_at, competition, scoresheet_started_at, home_team_id, away_team_id, home_label, away_label, home_external, away_external, home:teams!games_home_team_id_fkey(id, name, club_id), away:teams!games_away_team_id_fkey(id, name, club_id)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!g) notFound();
  const team =
    g.home?.id === teamId ? g.home : g.away?.id === teamId ? g.away : null;
  if (!team) notFound();

  const { data: sheet } = await supabase
    .from("scoresheets")
    .select("id")
    .eq("game_id", id)
    .maybeSingle();
  const [
    { data: canEdit },
    { data: roster },
    { data: staff },
    { data: coaches },
    { data: isSigned },
    { data: sig },
  ] = await Promise.all([
    supabase.rpc("can_edit_roster", { p_game_id: id, p_team_id: teamId }),
    supabase
      .from("game_rosters")
      .select(
        "player_id, jersey_number, is_captain, is_starter, player:players(first_name, last_name)",
      )
      .eq("game_id", id)
      .eq("team_id", teamId),
    supabase
      .from("game_team_staff")
      .select("head_coach, assistant_coach")
      .eq("game_id", id)
      .eq("team_id", teamId)
      .maybeSingle(),
    supabase.from("team_coaches").select("user_id").eq("team_id", teamId),
    supabase.rpc("roster_signed", { p_game_id: id, p_team_id: teamId }),
    supabase
      .from("game_roster_signatures")
      .select("name, signed_at")
      .eq("game_id", id)
      .eq("team_id", teamId)
      .maybeSingle(),
  ]);
  const usesSignedList = (
    SIGNED_LIST_COMPETITIONS as readonly string[]
  ).includes(g.competition);
  const teamPerson = user.teamIds.has(teamId);
  const signedNote = isSigned && sig && (
    <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
      ✅ Lista a fost confirmată și semnată de <strong>{sig.name}</strong> (
      {formatDateTime(sig.signed_at)}).
    </p>
  );

  const title = `${sideName(g, "home", g.home)} – ${sideName(g, "away", g.away)}`;
  if (sheet) {
    return (
      <>
        <PageTitle back={`/meci/${id}`} sub={title}>
          Jucătorii {team.name}
        </PageTitle>
        <Card>
          <p className="text-sm text-slate-600">
            Foaia de joc a fost deschisă: jucătorii se modifică acum pe foaie,
            de arbitri și oficialii de masă.
          </p>
          {canEdit && (
            <Link
              href={`/foaie/${sheet.id}/echipe`}
              className="mt-2 inline-block text-sm font-semibold text-brand-700 underline"
            >
              Echipele pe foaia de joc ›
            </Link>
          )}
        </Card>
      </>
    );
  }
  // signed list, seen by its own coach: read-only
  if (!canEdit && isSigned && teamPerson) {
    return (
      <>
        <PageTitle
          back={`/meci/${id}`}
          sub={`${title} · ${formatDateTime(g.starts_at)}`}
        >
          Jucătorii {team.name}
        </PageTitle>
        {justSigned && (
          <p className="mb-3 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">
            Mulțumim! Lista a fost semnată.
          </p>
        )}
        {signedNote}
        <RosterSummary
          rows={roster ?? []}
          headCoach={staff?.head_coach ?? null}
          assistantCoach={staff?.assistant_coach ?? null}
        />
        <p className="mt-3 text-sm text-slate-600">
          Lista nu mai poate fi modificată de antrenori. Dacă este o greșeală,
          cereți oficialilor de masă sau arbitrilor să o corecteze; după
          corectare va trebui să semnați din nou.
        </p>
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
  const list = await pickablePlayers(
    team.club_id,
    teamId,
    new Set(onRoster.keys()),
    gameDay,
    g.competition === "national",
  );

  // the team's previous list, to copy in one tap when this one is still empty
  let previous: {
    label: string;
    picked: string[];
    numbers: Record<string, string>;
    captain: string;
    starters: string[];
  } | null = null;
  if (!(roster ?? []).length) {
    const { data: earlier } = await supabase
      .from("games")
      .select(
        "id, starts_at, home_team_id, home_label, away_label, home_external, away_external, home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name)",
      )
      .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`)
      .neq("id", id)
      .lte("starts_at", g.starts_at)
      .order("starts_at", { ascending: false })
      .limit(10);
    const ids = (earlier ?? []).map((e) => e.id);
    const { data: rows } = ids.length
      ? await supabase
          .from("game_rosters")
          .select("game_id, player_id, jersey_number, is_captain, is_starter")
          .eq("team_id", teamId)
          .in("game_id", ids)
      : { data: [] };
    const last = (earlier ?? []).find((e) =>
      (rows ?? []).some((r) => r.game_id === e.id),
    );
    if (last) {
      const mine = (rows ?? []).filter(
        (r) => r.game_id === last.id && list.some((p) => p.id === r.player_id),
      );
      const opponent =
        last.home_team_id === teamId
          ? sideName(last, "away", last.away)
          : sideName(last, "home", last.home);
      previous = {
        label: `vs ${opponent}, ${formatDateTime(last.starts_at)}`,
        picked: mine.map((r) => r.player_id),
        numbers: Object.fromEntries(
          mine.map((r) => [r.player_id, r.jersey_number ?? ""]),
        ),
        captain: mine.find((r) => r.is_captain)?.player_id ?? "",
        starters: mine.filter((r) => r.is_starter).map((r) => r.player_id),
      };
      if (!previous.picked.length) previous = null;
    }
  }

  let headCoach = staff?.head_coach ?? "";
  if (!staff && coaches?.length) {
    const names = await getNames(coaches.map((c) => c.user_id));
    headCoach = names.get(coaches[0].user_id) ?? "";
  }

  return (
    <>
      <PageTitle
        back={`/meci/${id}`}
        sub={`${title} · ${formatDateTime(g.starts_at)}`}
      >
        Jucătorii {team.name}
      </PageTitle>
      {signedNote}
      {isSigned && !teamPerson && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Dacă modificați lista, semnătura antrenorului se anulează și el
          trebuie să semneze din nou.
        </p>
      )}
      {!isSigned &&
        teamPerson &&
        usesSignedList &&
        !g.scoresheet_started_at && (
          <div className="mb-3 rounded-lg border border-court-orange/40 bg-orange-50 px-3 py-2 text-sm text-brand-900">
            {(roster ?? []).length > 0 &&
            (roster ?? []).filter((r) => r.is_starter).length === 5 ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Lista și cei 5 de start sunt salvați. Confirmați și semnați
                  lista pentru foaia de joc.
                </span>
                <LinkButton href={`/meci/${id}/jucatori/${teamId}/confirma`}>
                  Confirmă lista
                </LinkButton>
              </div>
            ) : (
              <span>
                Pași: alegeți jucătorii (max. 12) și numerele, marcați cei 5 de
                start, salvați, apoi apăsați „Confirmă lista” și semnați.
              </span>
            )}
          </div>
        )}
      {g.scoresheet_started_at && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Meciul a început. Modificați lista doar dacă este o greșeală pe foaia
          de joc.
        </p>
      )}
      {list.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">
            Clubul nu are încă jucători. Adăugați-i din meniul Jucători.
          </p>
        </Card>
      ) : (
        <RosterEditor
          key={[...onRoster.keys()].join()}
          action={saveRoster}
          hidden={{ game_id: id, team_id: teamId }}
          players={list}
          picked={[...onRoster.keys()]}
          numbers={Object.fromEntries(
            (roster ?? []).map((r) => [r.player_id, r.jersey_number]),
          )}
          captain={(roster ?? []).find((r) => r.is_captain)?.player_id ?? ""}
          starters={(roster ?? [])
            .filter((r) => r.is_starter)
            .map((r) => r.player_id)}
          headCoach={headCoach}
          assistantCoach={staff?.assistant_coach ?? ""}
          previous={previous}
        />
      )}

      <SectionTitle>Jucător care nu este în lista clubului</SectionTitle>
      <Card>
        <ActionForm action={rosterQuickAdd} resetOnSuccess>
          <input type="hidden" name="game_id" value={id} />
          <input type="hidden" name="team_id" value={teamId} />
          <div className="grid grid-cols-[5rem_1fr] gap-3">
            <Field label="Nr.">
              <input
                name="jersey_number"
                required
                inputMode="numeric"
                pattern="00|[0-9]|[1-9][0-9]"
                maxLength={2}
                className={`${inputClass} text-center`}
              />
            </Field>
            <Field label="Nume">
              <input
                name="last_name"
                required
                autoComplete="off"
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Prenume">
            <input
              name="first_name"
              required
              autoComplete="off"
              className={inputClass}
            />
          </Field>
          <p className="text-xs text-slate-500">
            Se adaugă direct pe lista acestui meci și în lista clubului, fără
            data nașterii (se completează ulterior). Salvați întâi lista de mai
            sus, dacă ați făcut modificări.
          </p>
          <SubmitButton variant="secondary">+ Adaugă pe listă</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
