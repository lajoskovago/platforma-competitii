import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import Link from "next/link";
import { Badge, Card, Field, LinkButton, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { RELATIONSHIP_LABEL, formatLegalDate } from "@/lib/legal";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { assignableTeams, clubTeams, teamLabel } from "@/lib/player-access";
import { formatDay, frbLicenceStatus, fullName, medicalStatus } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";
import { LicenceUploadFields } from "@/components/licence-upload-fields";
import { deletePlayer, deletePlayerLicenceFile, revokePlayerConsent, savePlayerLicence, savePlayerTeams, transferPlayer, updatePlayer } from "../actions";
import { PlayerFields, TeamChecks } from "../player-form";
import { ConsentLinkButton } from "./consent-link-button";

export default async function PlayerPage({ params, searchParams }: PageProps<"/jucatori/[id]">) {
  const { id } = await params;
  const justSigned = (await searchParams).acord === "1";
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { data: p } = await supabase
    .from("players")
    .select("*, club:clubs(id, name, city), player_teams(team_id)")
    .eq("id", id)
    .maybeSingle();
  if (!p || !p.club) notFound();

  const [{ data: canEdit }, teams, { data: transfers }, { data: games }, { data: allClubs }, { data: consents }] = await Promise.all([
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
    supabase
      .from("player_consents")
      .select("id, signer_name, relationship, signer_phone, version, image, signed_at, revoked_at")
      .eq("player_id", id)
      .order("signed_at", { ascending: false }),
  ]);
  const consent = (consents ?? []).find((c) => !c.revoked_at);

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
          <SectionTitle>Acordul părintelui</SectionTitle>
          <Card>
            {justSigned && consent && (
              <p className="mb-3 rounded-lg bg-emerald-50 p-2 text-sm font-semibold text-emerald-800">✓ Acordul a fost semnat.</p>
            )}
            {consent ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm">
                  <Badge tone="green">Acord semnat</Badge>
                  <p className="mt-1.5">
                    {consent.signer_name} · {RELATIONSHIP_LABEL[consent.relationship] ?? consent.relationship}
                    {consent.signer_phone ? ` · ${consent.signer_phone}` : ""}
                  </p>
                  <p className="text-xs text-slate-500">
                    Semnat la {formatDateTime(consent.signed_at)} · textul din {formatLegalDate(consent.version)}
                  </p>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the database */}
                <img src={consent.image} alt={`Semnătura: ${consent.signer_name}`} className="h-12 max-w-40 object-contain" />
              </div>
            ) : (
              <>
                <Badge tone="amber">Fără acord semnat</Badge>
                <p className="mt-2 text-sm text-slate-600">
                  Părintele (sau jucătorul, dacă e major) semnează acordul pe acest telefon, sau pe al lui, din linkul trimis
                  pe WhatsApp.
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <LinkButton href={`/jucatori/${p.id}/acord`} full>
                    ✍️ Semnează acordul
                  </LinkButton>
                  <ConsentLinkButton playerId={p.id} playerName={fullName(p)} />
                </div>
              </>
            )}
            {consent && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <Link href={`/jucatori/${p.id}/acord`} className="text-sm font-semibold text-brand-700 underline">
                  Semnează din nou
                </Link>
                <ActionForm action={revokePlayerConsent} className="" confirm="Părintele a retras acordul?">
                  <input type="hidden" name="consent_id" value={consent.id} />
                  <button className="min-h-9 rounded px-2 text-xs text-red-700 hover:bg-red-50">Acordul a fost retras</button>
                </ActionForm>
              </div>
            )}
            {(consents ?? []).some((c) => c.revoked_at) && (
              <p className="mt-2 text-xs text-slate-500">
                Retrase:{" "}
                {(consents ?? [])
                  .filter((c) => c.revoked_at)
                  .map((c) => `${c.signer_name} (retras la ${formatDateTime(c.revoked_at!)})`)
                  .join(", ")}
              </p>
            )}
          </Card>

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
              <LicenceUploadFields hasFile={!!p.frb_licence_file} eidUrl={p.frb_eid_url} />
              <SubmitButton variant="secondary">Salvează legitimația</SubmitButton>
            </ActionForm>
            {p.frb_licence_file && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
                <a href={`/jucatori/${p.id}/legitimatie`} target="_blank" className="font-semibold text-brand-700 underline">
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
