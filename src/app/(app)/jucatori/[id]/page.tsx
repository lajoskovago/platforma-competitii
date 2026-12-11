import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PhotoFileInput } from "@/components/photo-file-input";
import { Badge, Card, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { assignableTeams, clubTeams, teamLabel } from "@/lib/player-access";
import { formatDay, frbLicenceStatus, fullName, medicalStatus } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";
import { deletePlayer, deletePlayerLicenceFile, savePlayerLicence, savePlayerTeams, transferPlayer, updatePlayer } from "../actions";
import { PlayerFields, TeamChecks } from "../player-form";

export default async function PlayerPage({ params }: PageProps<"/jucatori/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { data: p } = await supabase
    .from("players")
    .select("*, club:clubs(id, name, city), player_teams(team_id)")
    .eq("id", id)
    .maybeSingle();
  if (!p || !p.club) notFound();

  const [{ data: canEdit }, teams, { data: transfers }, { data: games }, { data: allClubs }] = await Promise.all([
    supabase.rpc("can_manage_club_players", { p_club_id: p.club_id }),
    clubTeams(p.club_id),
    supabase
      .from("player_transfers")
      .select("id, moved_at, from:clubs!player_transfers_from_club_id_fkey(name), to:clubs!player_transfers_to_club_id_fkey(name)")
      .eq("player_id", id)
      .order("moved_at", { ascending: false }),
    supabase
      .from("game_rosters")
      .select("jersey_number, game:games(id, starts_at, home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name))")
      .eq("player_id", id),
    user.isAdmin ? supabase.from("clubs").select("id, name").order("name") : Promise.resolve({ data: null }),
  ]);

  const med = medicalStatus(p.medical_valid_until);
  const frb = frbLicenceStatus(p);
  const mine = new Set(p.player_teams.map((t) => t.team_id));
  const assignable = assignableTeams(user, p.club_id, teams);
  const teamNames = teams.filter((t) => mine.has(t.id)).map(teamLabel);
  const played = [...(games ?? [])]
    .filter((g) => g.game)
    .sort((a, b) => b.game!.starts_at.localeCompare(a.game!.starts_at));

  return (
    <>
      <PageTitle back={`/jucatori?club=${p.club_id}`} sub={`${p.club.name} · ${p.licence ? `Licența ${p.licence}` : "fără licență încă"}${p.frb_licence ? ` · Legitimație FRB ${p.frb_licence}` : ""}`}>
        {fullName(p)}
      </PageTitle>

      <Card>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="flex size-10 items-center justify-center rounded-full bg-slate-900 font-mono font-bold text-white">
            {p.jersey_number ?? "–"}
          </span>
          {p.birth_date ? (
            <span>
              Născut{p.gender === "F" ? "ă" : ""} la {formatDay(p.birth_date)}
            </span>
          ) : (
            <Badge tone="amber">Date incomplete: completați data nașterii pentru licență</Badge>
          )}
          <Badge tone={med.tone}>{med.label}</Badge>
          <Badge tone={frb.tone}>{frb.label}</Badge>
        </div>
        <p className="mt-2 text-sm text-slate-600">{teamNames.length ? `Echipe: ${teamNames.join(", ")}` : "Nu este repartizat la nicio echipă."}</p>
      </Card>

      {canEdit && (
        <>
          <SectionTitle>Date personale</SectionTitle>
          <Card>
            <ActionForm action={updatePlayer}>
              <input type="hidden" name="player_id" value={p.id} />
              <PlayerFields p={p} />
              <SubmitButton>Salvează</SubmitButton>
            </ActionForm>
          </Card>

          <SectionTitle>Legitimație FRB</SectionTitle>
          <Card>
            <ActionForm action={savePlayerLicence}>
              <input type="hidden" name="player_id" value={p.id} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Număr legitimație">
                  <input name="frb_licence" maxLength={30} defaultValue={p.frb_licence ?? ""} autoComplete="off" className={inputClass} />
                </Field>
                <Field label="Valabilă până la" hint="Viza pe sezon">
                  <input name="frb_licence_valid_until" type="date" defaultValue={p.frb_licence_valid_until ?? ""} className={inputClass} />
                </Field>
              </div>
              <Field
                label={p.frb_licence_file ? "Înlocuiește documentul (opțional)" : "Documentul legitimației"}
                hint="PDF sau poză (JPG, PNG, WebP). Pozele se micșorează automat; PDF cel mult 5 MB"
              >
                <PhotoFileInput
                  name="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:font-semibold"
                />
              </Field>
              <SubmitButton variant="secondary">Salvează legitimația</SubmitButton>
            </ActionForm>
            {p.frb_licence_file && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
                <a href={`/jucatori/${p.id}/legitimatie`} target="_blank" className="font-semibold text-orange-700 underline">
                  📄 Vezi legitimația
                </a>
                <ActionForm action={deletePlayerLicenceFile} className="" confirm="Ștergeți documentul legitimației?">
                  <input type="hidden" name="player_id" value={p.id} />
                  <button className="min-h-9 rounded px-2 text-xs text-red-700 hover:bg-red-50">Șterge documentul</button>
                </ActionForm>
              </div>
            )}
          </Card>

          {assignable.length > 0 && (
            <>
              <SectionTitle>Echipe</SectionTitle>
              <Card>
                <ActionForm action={savePlayerTeams}>
                  <input type="hidden" name="player_id" value={p.id} />
                  <TeamChecks teams={assignable.map((t) => ({ id: t.id, label: teamLabel(t) }))} checked={mine} />
                  <p className="text-xs text-slate-500">Un jucător poate juca la mai multe echipe ale clubului.</p>
                  <SubmitButton variant="secondary">Salvează echipele</SubmitButton>
                </ActionForm>
              </Card>
            </>
          )}
        </>
      )}

      {user.isAdmin && allClubs && (
        <>
          <SectionTitle>Transfer la alt club</SectionTitle>
          <Card>
            <ActionForm action={transferPlayer} confirm="Transferați jucătorul? Va fi scos de la echipele clubului actual.">
              <input type="hidden" name="player_id" value={p.id} />
              <Field label="Clubul nou" hint="Licența și istoricul rămân. Jucătorul este scos de la echipele clubului actual.">
                <select name="to_club_id" required defaultValue="" className={inputClass}>
                  <option value="" disabled>
                    Alegeți clubul…
                  </option>
                  {allClubs
                    .filter((c) => c.id !== p.club_id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </Field>
              <SubmitButton variant="secondary">Transferă</SubmitButton>
            </ActionForm>
          </Card>
        </>
      )}

      {(transfers ?? []).length > 0 && (
        <>
          <SectionTitle>Istoric transferuri</SectionTitle>
          <Card className="space-y-1 text-sm">
            {transfers!.map((t) => (
              <p key={t.id}>
                {formatDateTime(t.moved_at)}: {t.from?.name ?? "—"} → {t.to?.name ?? "—"}
              </p>
            ))}
          </Card>
        </>
      )}

      {played.length > 0 && (
        <>
          <SectionTitle>Meciuri ({played.length})</SectionTitle>
          <Card className="space-y-1 text-sm">
            {played.map((g) => (
              <p key={g.game!.id}>
                <a href={`/meci/${g.game!.id}`} className="underline">
                  {formatDateTime(g.game!.starts_at)} · {g.game!.home?.name} – {g.game!.away?.name}
                </a>{" "}
                <span className="text-slate-500">#{g.jersey_number}</span>
              </p>
            ))}
          </Card>
        </>
      )}

      {canEdit && (
        <div className="mt-8">
          <ActionForm action={deletePlayer} confirm={`Ștergeți jucătorul ${fullName(p)}? ${p.licence ? `Licența ${p.licence} nu se mai poate folosi.` : ""}`}>
            <input type="hidden" name="player_id" value={p.id} />
            <SubmitButton variant="danger">Șterge jucătorul</SubmitButton>
          </ActionForm>
          <p className="mt-1 text-xs text-slate-500">
            Ștergeți doar jucătorii adăugați din greșeală. Cei care au jucat meciuri rămân, pentru istoric.
          </p>
        </div>
      )}
    </>
  );
}
