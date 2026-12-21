import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { StandingsTable } from "@/components/public/standings";
import { Badge, Card, Empty, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { COMPETITION_STATUS_LABEL, STAGE_KIND_LABEL, brandAssetUrl } from "@/lib/competitions";
import { rankGroup, type RankGame } from "@/lib/ranking";
import { createSupabaseServer } from "@/lib/supabase/server";
import {
  addCompetitionTeam,
  addGame,
  addStage,
  clearGroupSchedule,
  deleteCompetition,
  deleteGame,
  deleteStage,
  generateSchedule,
  removeBrandImage,
  removeCompetitionTeam,
  setGroupTeams,
  updateCompetition,
  updateGame,
  uploadBrandImage,
} from "../../actions";
import { BrandImageEditor } from "../../brand-image-editor";

export const metadata: Metadata = { title: "Competiție" };

const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Bucharest",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
function localDateTime(iso: string) {
  const p = Object.fromEntries(parts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
const dayLabel = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", weekday: "short", day: "numeric", month: "short" });

export default async function CompetitionPage({ params }: PageProps<"/organizator/[code]/[competitionId]">) {
  const { code, competitionId } = await params;
  const user = await requireUser();
  if (!user.isMaster && !user.customOrganisers.includes(code)) redirect(APP_HOME);

  const supabase = await createSupabaseServer();
  const { data: comp } = await supabase
    .from("competitions")
    .select("id, organiser, category_id, name, slug, season, about, accent, status, logo_path, banner_path, org:organisers(name, slug, published)")
    .eq("id", competitionId)
    .maybeSingle();
  if (!comp || comp.organiser !== code) notFound();

  const [{ data: teams }, { data: clubs }, { data: stages }, { data: gyms }] = await Promise.all([
    supabase.from("teams").select("id, name, club:clubs(name)").eq("category_id", comp.category_id).order("name"),
    supabase.from("clubs").select("id, name, city").order("name"),
    supabase
      .from("competition_stages")
      .select("id, name, kind, legs, position, groups:stage_groups(id, name, position, teams:stage_group_teams(team_id))")
      .eq("competition_id", competitionId)
      .order("position"),
    supabase.from("gyms").select("id, name, city").order("city").order("name"),
  ]);
  const groupIds = (stages ?? []).flatMap((s) => s.groups.map((g) => g.id));
  const { data: games } = groupIds.length
    ? await supabase
        .from("games")
        .select("id, stage_group_id, home_team_id, away_team_id, home_label, away_label, label, starts_at, gym_id, status, home_score, away_score")
        .in("stage_group_id", groupIds)
        .order("starts_at")
    : { data: [] };

  const teamName = (id: string | null) => (teams ?? []).find((t) => t.id === id)?.name ?? "?";
  const playingTeams = new Set((games ?? []).flatMap((g) => [g.home_team_id, g.away_team_id]));
  const publicUrl = comp.org?.slug ? `/c/${comp.org.slug}/${comp.slug}` : null;
  const isPublic = comp.org?.published && comp.status !== "draft";

  return (
    <>
      <PageTitle back={`/organizator/${code}`} sub={`${comp.org?.name ?? ""} · Sezonul ${comp.season}`}>
        {comp.name}
      </PageTitle>

      <Card className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          <Badge tone={comp.status === "published" ? "green" : comp.status === "finished" ? "gray" : "amber"}>
            {COMPETITION_STATUS_LABEL[comp.status]}
          </Badge>{" "}
          {isPublic && publicUrl ? (
            <Link href={publicUrl} className="font-semibold text-brand-700 underline">
              Vezi pagina publică
            </Link>
          ) : !comp.org?.published ? (
            <span className="text-slate-500">Pagina organizatorului nu este încă publicată.</span>
          ) : null}
        </span>
        <span className="text-xs text-slate-500">
          {(teams ?? []).length} echipe · {(games ?? []).length} meciuri
        </span>
      </Card>

      {/* ------------------------------------------------ teams */}
      <section>
        <SectionTitle>Echipe înscrise</SectionTitle>
        <Card className="space-y-4">
          {(teams ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">Nicio echipă. Adăugați-le mai jos.</p>
          ) : (
            <ul className="grid gap-x-6 sm:grid-cols-2">
              {(teams ?? []).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1.5 text-sm">
                  <span className="min-w-0 truncate">
                    <strong>{t.name}</strong>
                    {t.club?.name && t.club.name !== t.name && <span className="text-slate-500"> · {t.club.name}</span>}
                  </span>
                  {!playingTeams.has(t.id) && (
                    <ActionForm action={removeCompetitionTeam} className="" confirm={`Scoateți ${t.name} din competiție?`}>
                      <input type="hidden" name="team_id" value={t.id} />
                      <input type="hidden" name="competition_id" value={comp.id} />
                      <button type="submit" className="text-xs font-semibold text-red-700 hover:underline">
                        Scoate
                      </button>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          )}
          <details className="rounded-lg border border-subtle px-3 py-2" open={(teams ?? []).length === 0}>
            <summary className="cursor-pointer text-sm font-semibold text-brand-700">+ Înscrie o echipă</summary>
            <ActionForm action={addCompetitionTeam} className="mt-3 grid gap-3 pb-2 sm:grid-cols-2" resetOnSuccess>
              <input type="hidden" name="competition_id" value={comp.id} />
              <Field label="Club existent" hint="Dacă clubul este deja în FiveCourt">
                <select name="club_id" defaultValue="" className={inputClass}>
                  <option value="">— club nou (completați alături) —</option>
                  {(clubs ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.city ? ` · ${c.city}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="sau club nou" hint="Numele clubului / asociației">
                <input name="club_name" className={inputClass} />
              </Field>
              <Field label="Orașul clubului nou">
                <input name="city" className={inputClass} />
              </Field>
              <Field label="Numele echipei" hint="Gol = numele clubului">
                <input name="team_name" className={inputClass} />
              </Field>
              <div>
                <SubmitButton>Înscrie echipa</SubmitButton>
              </div>
            </ActionForm>
          </details>
        </Card>
      </section>

      {/* ------------------------------------------------ stages */}
      <section>
        <SectionTitle>Format și program</SectionTitle>
        {(stages ?? []).length === 0 && (
          <Empty>Alegeți formatul: un campionat în care joacă toți cu toți, grupe, sau un playoff. Puteți combina mai multe faze.</Empty>
        )}
        <div className="space-y-4">
          {(stages ?? []).map((s) => (
            <Card key={s.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-navy">
                  {s.name}{" "}
                  <span className="text-sm font-normal text-slate-500">
                    · {STAGE_KIND_LABEL[s.kind]}
                    {s.kind !== "knockout" && (s.legs === 2 ? " · tur-retur" : s.legs > 2 ? ` · ${s.legs} manșe` : " · o singură manșă")}
                  </span>
                </h3>
                <ActionForm action={deleteStage} className="" confirm={`Ștergeți faza „${s.name}” cu tot programul ei?`}>
                  <input type="hidden" name="stage_id" value={s.id} />
                  <button type="submit" className="text-xs font-semibold text-red-700 hover:underline">
                    Șterge faza
                  </button>
                </ActionForm>
              </div>

              {[...s.groups]
                .sort((a, b) => a.position - b.position)
                .map((g) => {
                  const members = g.teams.map((t) => t.team_id);
                  const gGames = (games ?? []).filter((x) => x.stage_group_id === g.id);
                  const ranking = rankGroup(members, gGames as RankGame[], (id) => teamName(id));
                  const rounds = [...new Set(gGames.map((x) => x.label ?? "Meciuri"))];
                  return (
                    <div key={g.id} className="space-y-3 rounded-xl border border-slate-200 p-3">
                      {s.groups.length > 1 && <h4 className="font-bold text-navy">{g.name}</h4>}

                      <details open={members.length === 0}>
                        <summary className="cursor-pointer text-sm font-semibold text-brand-700">
                          Echipele {s.kind === "knockout" ? "fazei" : "grupei"} ({members.length})
                        </summary>
                        <ActionForm action={setGroupTeams} className="mt-2 space-y-2">
                          <input type="hidden" name="group_id" value={g.id} />
                          <div className="grid gap-1 sm:grid-cols-2">
                            {(teams ?? []).map((t) => (
                              <label key={t.id} className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm hover:bg-slate-50">
                                <input type="checkbox" name="team_id" value={t.id} defaultChecked={members.includes(t.id)} className="h-4 w-4" />
                                {t.name}
                              </label>
                            ))}
                          </div>
                          <SubmitButton variant="secondary" full={false}>
                            Salvează echipele
                          </SubmitButton>
                        </ActionForm>
                      </details>

                      {s.kind !== "knockout" && members.length > 1 && gGames.length > 0 && (
                        <StandingsTable ranking={ranking} teamName={(id) => teamName(id)} />
                      )}

                      {s.kind !== "knockout" && gGames.length === 0 && members.length > 1 && (
                        <div className="rounded-lg bg-slate-50 p-3">
                          <p className="mb-2 text-sm font-semibold text-navy">Generează programul (toți cu toți)</p>
                          <ActionForm action={generateSchedule} className="grid gap-3 sm:grid-cols-4">
                            <input type="hidden" name="group_id" value={g.id} />
                            <Field label="Prima etapă">
                              <input type="date" name="start" required className={inputClass} />
                            </Field>
                            <Field label="Ora">
                              <input type="time" name="time" defaultValue="19:00" className={inputClass} />
                            </Field>
                            <Field label="O etapă la fiecare">
                              <select name="every" defaultValue="7" className={inputClass}>
                                <option value="7">săptămână</option>
                                <option value="14">2 săptămâni</option>
                                <option value="1">zi (turneu)</option>
                              </select>
                            </Field>
                            <Field label="Sala (opțional)">
                              <select name="gym_id" defaultValue="" className={inputClass}>
                                <option value="">—</option>
                                {(gyms ?? []).map((x) => (
                                  <option key={x.id} value={x.id}>
                                    {x.city} · {x.name}
                                  </option>
                                ))}
                              </select>
                            </Field>
                            <div className="sm:col-span-4">
                              <SubmitButton full={false}>Generează programul</SubmitButton>
                              <p className="mt-1 text-xs text-slate-500">
                                Datele, orele și sălile se pot schimba apoi pentru fiecare meci.
                              </p>
                            </div>
                          </ActionForm>
                        </div>
                      )}

                      {rounds.map((round) => {
                        const list = gGames.filter((x) => (x.label ?? "Meciuri") === round);
                        const open = list.some((x) => x.status === "scheduled");
                        return (
                          <details key={round} open={open && rounds.length <= 3} className="rounded-lg border border-slate-100">
                            <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-navy">
                              {round}{" "}
                              <span className="font-normal text-slate-500">
                                · {dayLabel.format(new Date(list[0].starts_at))}
                                {!open && " · jucată"}
                              </span>
                            </summary>
                            <ul className="divide-y divide-slate-100">
                              {list.map((x) => {
                                const { date, time } = localDateTime(x.starts_at);
                                return (
                                  <li key={x.id} className="px-3 py-2">
                                    <ActionForm action={updateGame} className="grid items-end gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
                                      <input type="hidden" name="game_id" value={x.id} />
                                      <input type="hidden" name="label" value={x.label ?? ""} />
                                      <div className="grid grid-cols-[1fr_4rem] items-center gap-x-2 gap-y-1 text-sm">
                                        <span className="truncate font-medium">{x.home_team_id ? teamName(x.home_team_id) : x.home_label}</span>
                                        <input
                                          name="home_score"
                                          type="number"
                                          min={0}
                                          inputMode="numeric"
                                          defaultValue={x.home_score ?? ""}
                                          aria-label="Scor gazde"
                                          className={`${inputClass} text-center tabular-nums`}
                                        />
                                        <span className="truncate font-medium">{x.away_team_id ? teamName(x.away_team_id) : x.away_label}</span>
                                        <input
                                          name="away_score"
                                          type="number"
                                          min={0}
                                          inputMode="numeric"
                                          defaultValue={x.away_score ?? ""}
                                          aria-label="Scor oaspeți"
                                          className={`${inputClass} text-center tabular-nums`}
                                        />
                                      </div>
                                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
                                        <input type="date" name="date" defaultValue={date} aria-label="Data" className={inputClass} />
                                        <input type="time" name="time" defaultValue={time} aria-label="Ora" className={inputClass} />
                                      </div>
                                      <select name="gym_id" defaultValue={x.gym_id ?? ""} aria-label="Sala" className={`${inputClass} sm:w-48`}>
                                        <option value="">Sala —</option>
                                        {(gyms ?? []).map((y) => (
                                          <option key={y.id} value={y.id}>
                                            {y.city} · {y.name}
                                          </option>
                                        ))}
                                      </select>
                                      <SubmitButton variant="secondary" full={false}>
                                        Salvează
                                      </SubmitButton>
                                    </ActionForm>
                                    <ActionForm action={deleteGame} className="mt-1 text-right" confirm="Ștergeți meciul?">
                                      <input type="hidden" name="game_id" value={x.id} />
                                      <button type="submit" className="text-xs text-red-700 hover:underline">
                                        Șterge meciul
                                      </button>
                                    </ActionForm>
                                  </li>
                                );
                              })}
                            </ul>
                          </details>
                        );
                      })}

                      {members.length > 1 && (
                        <details className="rounded-lg border border-dashed border-slate-300 px-3 py-2">
                          <summary className="cursor-pointer text-sm font-semibold text-brand-700">
                            + Adaugă un meci{s.kind === "knockout" ? " (sfert, semifinală, finală…)" : ""}
                          </summary>
                          <ActionForm action={addGame} className="mt-3 grid gap-3 pb-2 sm:grid-cols-3" resetOnSuccess>
                            <input type="hidden" name="group_id" value={g.id} />
                            <Field label="Gazde">
                              <select name="home_team_id" required defaultValue="" className={inputClass}>
                                <option value="" disabled>
                                  Alegeți…
                                </option>
                                {members.map((id) => (
                                  <option key={id} value={id}>
                                    {teamName(id)}
                                  </option>
                                ))}
                              </select>
                            </Field>
                            <Field label="Oaspeți">
                              <select name="away_team_id" required defaultValue="" className={inputClass}>
                                <option value="" disabled>
                                  Alegeți…
                                </option>
                                {members.map((id) => (
                                  <option key={id} value={id}>
                                    {teamName(id)}
                                  </option>
                                ))}
                              </select>
                            </Field>
                            <Field label="Etichetă" hint={s.kind === "knockout" ? "ex. Semifinala 1, Finala" : "ex. Etapa 3"}>
                              <input name="label" className={inputClass} />
                            </Field>
                            <Field label="Data">
                              <input type="date" name="date" required className={inputClass} />
                            </Field>
                            <Field label="Ora">
                              <input type="time" name="time" defaultValue="19:00" className={inputClass} />
                            </Field>
                            <Field label="Sala">
                              <select name="gym_id" defaultValue="" className={inputClass}>
                                <option value="">—</option>
                                {(gyms ?? []).map((y) => (
                                  <option key={y.id} value={y.id}>
                                    {y.city} · {y.name}
                                  </option>
                                ))}
                              </select>
                            </Field>
                            <div>
                              <SubmitButton>Adaugă meciul</SubmitButton>
                            </div>
                          </ActionForm>
                        </details>
                      )}

                      {gGames.some((x) => x.status === "scheduled") && (
                        <ActionForm action={clearGroupSchedule} className="" confirm="Ștergeți toate meciurile nejucate din această grupă?">
                          <input type="hidden" name="group_id" value={g.id} />
                          <button type="submit" className="text-xs font-semibold text-red-700 hover:underline">
                            Șterge meciurile nejucate
                          </button>
                        </ActionForm>
                      )}
                    </div>
                  );
                })}
            </Card>
          ))}
        </div>

        <details className="mt-3 rounded-xl border border-subtle bg-surface px-4 py-2" open={(stages ?? []).length === 0}>
          <summary className="cursor-pointer text-sm font-semibold text-brand-700">+ Adaugă o fază</summary>
          <ActionForm action={addStage} className="mt-3 grid gap-3 pb-2 sm:grid-cols-2">
            <input type="hidden" name="competition_id" value={comp.id} />
            <Field label="Formatul">
              <select name="kind" defaultValue="league" className={inputClass}>
                <option value="league">{STAGE_KIND_LABEL.league}</option>
                <option value="groups">{STAGE_KIND_LABEL.groups}</option>
                <option value="knockout">{STAGE_KIND_LABEL.knockout}</option>
              </select>
            </Field>
            <Field label="Numele fazei (opțional)" hint="ex. Sezonul regulat, Faza grupelor, Playoff">
              <input name="name" className={inputClass} />
            </Field>
            <Field label="De câte ori se întâlnesc echipele" hint="Pentru campionat și grupe">
              <select name="legs" defaultValue="2" className={inputClass}>
                <option value="1">o dată</option>
                <option value="2">tur-retur</option>
                <option value="3">de 3 ori</option>
                <option value="4">de 4 ori</option>
              </select>
            </Field>
            <Field label="Număr de grupe" hint="Doar pentru formatul cu grupe">
              <input name="groups" type="number" min={2} max={16} defaultValue={2} className={inputClass} />
            </Field>
            <div>
              <SubmitButton>Adaugă faza</SubmitButton>
            </div>
          </ActionForm>
        </details>
      </section>

      {/* ------------------------------------------------ settings and branding */}
      <section>
        <SectionTitle>Setări și imagine</SectionTitle>
        <Card>
          <ActionForm action={updateCompetition} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="competition_id" value={comp.id} />
            <Field label="Numele">
              <input name="name" required defaultValue={comp.name} className={inputClass} />
            </Field>
            <Field label="Sezonul">
              <input name="season" defaultValue={comp.season} className={inputClass} />
            </Field>
            <Field label="Starea">
              <select name="status" defaultValue={comp.status} className={inputClass}>
                {Object.entries(COMPETITION_STATUS_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Culoare proprie (opțional)" hint="Nebifat = culoarea organizatorului">
              <span className="flex items-center gap-3">
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="accent_on" defaultChecked={!!comp.accent} className="h-4 w-4" />
                  Folosește
                </label>
                <input name="accent" type="color" defaultValue={comp.accent ?? "#FF5E1A"} className="h-11 w-24 rounded-lg border border-subtle" />
              </span>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Despre competiție (regulament pe scurt, premii…)">
                <textarea name="about" rows={3} maxLength={2000} defaultValue={comp.about ?? ""} className={inputClass} />
              </Field>
            </div>
            <div>
              <SubmitButton>Salvează</SubmitButton>
            </div>
          </ActionForm>
        </Card>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_2fr]">
          <Card>
            <h3 className="mb-2 text-sm font-bold text-navy">Logo propriu (opțional)</h3>
            <BrandImageEditor
              action={uploadBrandImage}
              removeAction={removeBrandImage}
              fields={{ competition_id: comp.id, slot: "logo" }}
              currentUrl={brandAssetUrl(comp.logo_path)}
              maxW={512}
              maxH={512}
              hint="Gol = logo-ul organizatorului."
            />
          </Card>
          <Card>
            <h3 className="mb-2 text-sm font-bold text-navy">Banner propriu (opțional)</h3>
            <BrandImageEditor
              action={uploadBrandImage}
              removeAction={removeBrandImage}
              fields={{ competition_id: comp.id, slot: "banner" }}
              currentUrl={brandAssetUrl(comp.banner_path)}
              maxW={1600}
              maxH={400}
              wide
              hint="Gol = bannerul organizatorului. Ideal 1600×400."
            />
          </Card>
        </div>
        {(teams ?? []).length === 0 && (
          <ActionForm action={deleteCompetition} className="mt-4" confirm={`Ștergeți competiția ${comp.name}?`}>
            <input type="hidden" name="competition_id" value={comp.id} />
            <SubmitButton variant="danger" full={false}>
              Șterge competiția
            </SubmitButton>
          </ActionForm>
        )}
      </section>
    </>
  );
}
