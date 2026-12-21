import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NominationLine } from "@/components/officials";
import { OfficialCombobox } from "@/components/official-combobox";
import { Badge, Card, Field, LinkButton, PageTitle, SectionTitle, buttonClass, inputClass } from "@/components/ui";
import { canAdminRegion, canStreamGame, nominationKinds, regionUsesNominations, requireUser } from "@/lib/auth";
import {
  NOMINATION_STATUS,
  POSITION_LABEL,
  REFEREE_POSITIONS,
  SCORESHEET_LABEL,
  TABLE_POSITIONS,
  TABLE_SKILL_LABEL,
  COMPETITION_LABEL,
  GAME_BLOCK_MINUTES,
  bucharestToISO,
  skillForPosition,
  formatDateTime,
  isoToBucharest,
  mapsLink,
  type OfficialPosition,
} from "@/lib/format";
import { getGame, getNames, sideName } from "@/lib/queries";
import { loadCoachDocuments } from "@/lib/coach-documents";
import { CoachDocumentsView } from "@/components/coach-documents";
import { createSupabaseServer } from "@/lib/supabase/server";
import { saveResult } from "../../grupa/actions";
import { openGameSheet } from "../../../foaie/actions";
import { respondNomination, saveNominations, setGameStream } from "../actions";
import { addMinutes, hoursLabel, hoursOverlap } from "@/lib/hours";
import { streamSite } from "@/lib/stream";
import { APP_HOME } from "@/lib/brand";
import { formatDay, frbLicenceStatus, fullName, medicalStatus, sortByJersey } from "@/lib/players";

export default async function GamePage({ params }: PageProps<"/meci/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const g = await getGame(id);
  if (!g) notFound();

  const home = sideName(g, "home", g.home);
  const away = sideName(g, "away", g.away);
  // national championship or friendly game (not part of a regional group)
  const standalone = g.competition !== "regional";
  // international games (e.g. FIBA Eurocup): no digital sheet or player lists; only table officials
  // are nominated (FIBA appoints the referees)
  const international = g.competition === "international";
  const comp = COMPETITION_LABEL[g.competition];
  // regions without nominations (SR6): every referee / table official of the region keeps the game
  // mixed SR5/SR6 championships: the region of the host club decides (same rule as the database)
  const { data: officialsRegion } = await (await createSupabaseServer()).rpc("game_officials_region", { p_game_id: g.id });
  const nominationsUsed = await regionUsesNominations(officialsRegion ?? g.gameRegion);
  const kinds = nominationKinds(user, officialsRegion ?? g.gameRegion, g.gym?.city);
  const nominateReferees = nominationsUsed && kinds.referees && !international;
  const nominateTable = nominationsUsed && kinds.table;
  const canNominate = nominateReferees || nominateTable;
  const regionOfficial = !nominationsUsed && user.isOfficial && user.region === officialsRegion;
  // games of outside organisers' championships are edited on their championship page
  const custom = g.competition === "custom";
  const canEditNational =
    standalone &&
    !custom &&
    (canAdminRegion(user, g.region) ||
      (!!g.home_team_id && user.teamIds.has(g.home_team_id)) ||
      (!!g.away_team_id && user.teamIds.has(g.away_team_id)));
  const myNominations = g.nominations.filter((n) => n.user_id === user.id);
  const bothSidesKnown = (g.home_team_id || g.home_external) && (g.away_team_id || g.away_external);
  // referees / table officials who confirmed can enter the final result once the game has started
  const started = g.starts_at <= new Date().toISOString();
  const officiating = regionOfficial || myNominations.some((n) => n.status === "accepted");
  const asOfficial = regionOfficial || myNominations.some((n) => n.status !== "rejected");
  const pendingOfficial = !officiating && myNominations.some((n) => n.status === "pending");
  const canEnterResult = canEditNational || (officiating && started);
  const { data: resultAuthor } = g.result_by
    ? await (await createSupabaseServer()).from("profile_names").select("full_name").eq("id", g.result_by).maybeSingle()
    : { data: null };

  return (
    <>
      <PageTitle
        back={standalone ? comp.path : g.group_id ? `/grupa/${g.group_id}` : APP_HOME}
        sub={
          <>
            {comp.long} · {g.category?.name}
            {g.groupInfo && (
              <>
                {" "}
                ·{" "}
                <Link href={`/grupa/${g.group_id}`} className="underline">
                  {g.groupInfo.tournament} · {g.groupInfo.name}
                </Link>
              </>
            )}
            {g.gameRegion && ` · ${g.gameRegion}`}
          </>
        }
      >
        {home} – {away}
      </PageTitle>

      <Card>
        <div className="text-sm text-slate-600">
          📅 {formatDateTime(g.starts_at)} {g.label && `· ${g.label}`}
        </div>
        {g.gym && (
          <div className="mt-1 text-sm">
            📍{" "}
            <a href={mapsLink(g.gym)} target="_blank" rel="noreferrer" className="underline">
              {g.gym.name}, {g.gym.city}
            </a>
          </div>
        )}
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-lg">
          <span className="font-semibold">{home}</span>
          <span className="rounded bg-slate-100 px-3 py-1 font-mono tabular-nums">
            {g.status === "played" ? `${g.home_score} – ${g.away_score}` : "–"}
          </span>
          <span className="text-right font-semibold">{away}</span>
        </div>
        {g.status === "forfeit_home" && <p className="mt-2 text-sm text-red-700">Neprezentare {home}</p>}
        {g.status === "forfeit_away" && <p className="mt-2 text-sm text-red-700">Neprezentare {away}</p>}
        {g.status !== "scheduled" && resultAuthor?.full_name && (
          <p className="mt-1 text-xs text-slate-500">Rezultat introdus de {resultAuthor.full_name}</p>
        )}
        {canEditNational && (
          <div className="mt-3">
            <LinkButton href={`${comp.path}/${g.id}/editeaza`} variant="secondary">
              Modifică meciul
            </LinkButton>
          </div>
        )}
      </Card>

      <StreamCard
        g={g}
        canEdit={
          user.isAdmin ||
          canEditNational ||
          canAdminRegion(user, g.gameRegion) ||
          canStreamGame(user, officialsRegion ?? g.gameRegion, g.gym?.city) ||
          (!!g.home_team_id && user.teamIds.has(g.home_team_id)) ||
          (!!g.away_team_id && user.teamIds.has(g.away_team_id))
        }
      />

      {/* My nominations */}
      {myNominations.map((n) => (
        <Card key={n.id} className="mt-4 border-brand-300">
          <div className="text-xs font-semibold uppercase text-brand-700">Nominalizarea mea</div>
          <div className="mt-1 font-semibold">{POSITION_LABEL[n.position as OfficialPosition]}</div>
          <div className="mt-1">
            <Badge tone={NOMINATION_STATUS[n.status].tone}>{NOMINATION_STATUS[n.status].label}</Badge>
          </div>
          {n.status === "rejected" && n.reason && <p className="mt-1 text-sm text-red-700">Motiv: {n.reason}</p>}
          <NominationAnswer nominationId={n.id} status={n.status} />
        </Card>
      ))}

      {bothSidesKnown &&
        g.competition !== "national" &&
        !international &&
        !custom &&
        (user.isAdmin || asOfficial ? (
          <SheetCard g={g} keeper />
        ) : (
          (user.isOfficial || (g.home_team_id && user.teamIds.has(g.home_team_id)) || (g.away_team_id && user.teamIds.has(g.away_team_id))) && (
            <SheetCard g={g} keeper={false} />
          )
        ))}

      {!international && (
      <RosterSection
        g={g}
        viewer={{
          isAdmin: user.isAdmin,
          isGameOfficial: asOfficial,
          teamIds: user.teamIds,
        }}
      />
      )}

      {(user.isAdmin || asOfficial) && !international && <CoachDocsSection g={g} />}

      {/* Officials: only for admins and officials (coaches and clubs do not see nominations) */}
      {!(user.isAdmin || user.isOfficial || user.canNominate || canNominate) ? null : international ? (
        <>
          <SectionTitle>Oficiali de masă</SectionTitle>
          <p className="-mt-1 mb-2 text-sm text-slate-500">Arbitrii sunt delegați de FIBA; aici se nominalizează doar oficialii de masă.</p>
          <OfficialsGrid positions={[...TABLE_POSITIONS]} g={g} admin={nominateTable} />
        </>
      ) : nominationsUsed ? (
        <>
          <SectionTitle>Arbitri</SectionTitle>
          <OfficialsGrid positions={[...REFEREE_POSITIONS]} g={g} admin={nominateReferees} />
          <SectionTitle>Oficiali de masă</SectionTitle>
          <OfficialsGrid positions={[...TABLE_POSITIONS]} g={g} admin={nominateTable} />
        </>
      ) : (
        <>
          <SectionTitle>Arbitri și oficiali</SectionTitle>
          <p className="text-sm text-slate-600">
            În această regiune oficialii nu se nominalizează în aplicație: numele arbitrilor și ale oficialilor de masă se
            trec pe foaia de joc, la „Semnături”. Orice arbitru sau oficial de masă din regiune poate deschide foaia.
          </p>
        </>
      )}

      {canNominate && <NominationEditor g={g} referees={nominateReferees} table={nominateTable} />}

      {/* Result for national / friendly games (regional results go through the group program page) */}
      {!canEditNational && bothSidesKnown && officiating && !started && (
        <p className="mt-4 text-sm text-slate-500">Rezultatul final se poate introduce după începerea meciului.</p>
      )}
      {!canEditNational && bothSidesKnown && pendingOfficial && started && (
        <p className="mt-4 text-sm text-slate-500">Confirmați prezența ca să puteți introduce rezultatul final.</p>
      )}

      {canEnterResult && bothSidesKnown && (
        <>
          <SectionTitle>Rezultat</SectionTitle>
          <Card>
            <ActionForm action={saveResult} className="space-y-2">
              <input type="hidden" name="game_id" value={g.id} />
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <Field label={home}>
                  <input name="home_score" type="number" inputMode="numeric" min={0} max={300} defaultValue={g.home_score ?? ""} className={`${inputClass} text-center text-lg`} />
                </Field>
                <span className="pb-3 text-slate-400">–</span>
                <Field label={away}>
                  <input name="away_score" type="number" inputMode="numeric" min={0} max={300} defaultValue={g.away_score ?? ""} className={`${inputClass} text-center text-lg`} />
                </Field>
              </div>
              <select name="status" defaultValue={g.status === "scheduled" ? "played" : g.status} className={inputClass}>
                <option value="played">Meci jucat</option>
                <option value="forfeit_home">Neprezentare {home}</option>
                <option value="forfeit_away">Neprezentare {away}</option>
                <option value="scheduled">Fără rezultat (programat)</option>
              </select>
              <SubmitButton variant="success">Salvează rezultatul</SubmitButton>
            </ActionForm>
          </Card>
        </>
      )}
    </>
  );
}

type G = NonNullable<Awaited<ReturnType<typeof getGame>>>;

function OfficialsGrid({ positions, g, admin }: { positions: OfficialPosition[]; g: G; admin: boolean }) {
  const filled = positions.filter((p) => g.nominations.some((n) => n.position === p));
  if (!filled.length) {
    return (
      <p className="text-sm text-slate-500">
        {admin ? "Nicio nominalizare încă." : "Nicio nominalizare confirmată încă."}
      </p>
    );
  }
  return (
    <Card className="space-y-2">
      {filled.map((p) => {
        const n = g.nominations.find((x) => x.position === p)!;
        return <NominationLine key={p} n={n} showReason={admin} />;
      })}
    </Card>
  );
}

function NominationAnswer({ nominationId, status }: { nominationId: string; status: string }) {
  return (
    <div className="mt-3 space-y-2">
      {status !== "accepted" && (
        <ActionForm action={respondNomination}>
          <input type="hidden" name="nomination_id" value={nominationId} />
          <input type="hidden" name="response" value="accepted" />
          <SubmitButton variant="success">✅ Confirm prezența</SubmitButton>
        </ActionForm>
      )}
      {status !== "rejected" && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-red-300 bg-white text-sm font-semibold text-red-700">
            ❌ Refuz
          </summary>
          <ActionForm action={respondNomination} className="mt-2 space-y-2">
            <input type="hidden" name="nomination_id" value={nominationId} />
            <input type="hidden" name="response" value="rejected" />
            <textarea
              name="reason"
              required
              rows={2}
              placeholder="Motivul refuzului (obligatoriu – trebuia trecut ca indisponibilitate?)"
              className={inputClass}
            />
            <SubmitButton variant="danger">Trimite refuzul</SubmitButton>
          </ActionForm>
        </details>
      )}
    </div>
  );
}

/** Admin: pick a person for each position, with availability warnings. */
async function NominationEditor({ g, referees, table }: { g: G; referees: boolean; table: boolean }) {
  const supabase = await createSupabaseServer();
  const { date, time } = isoToBucharest(g.starts_at);

  const [{ data: people }, { data: unavailable }, { data: sameDay }] = await Promise.all([
    supabase.from("profile_names").select("*").or("is_referee.eq.true,is_table_official.eq.true").order("full_name"),
    supabase
      .from("official_unavailability")
      .select("user_id, start_time, end_time, note")
      .lte("start_date", date)
      .gte("end_date", date),
    supabase
      .from("games")
      .select("id, starts_at, gym_id, gym:gyms(city), game_officials(user_id, status)")
      .gte("starts_at", bucharestToISO(date, "00:00"))
      .lte("starts_at", bucharestToISO(date, "23:59"))
      .neq("id", g.id),
  ]);

  const regionPeople = (people ?? []).filter((p) => !g.gameRegion || p.region === g.gameRegion);
  /**
   * warnings: real conflicts (shown with ⚠️, listed last)
   * notes:    other games that day that do not block
   * Rules for another game of the same person that day:
   *   - in another city            -> conflict (officials work in one city per day)
   *   - same gym                   -> fine (tournament games one after another)
   *   - other gym, same city       -> conflict only if starts are < GAME_BLOCK_MINUTES apart
   */
  const cityKey = (c: string | null | undefined) =>
    (c ?? "")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .trim();
  const thisCity = cityKey(g.gym?.city);
  const check = (uid: string) => {
    const warnings: string[] = [];
    const notes: string[] = [];
    for (const u of (unavailable ?? []).filter((x) => x.user_id === uid)) {
      // the game (start + GAME_BLOCK_MINUTES) overlaps the unavailable hours of that day
      if (hoursOverlap(u.start_time, u.end_time, time, addMinutes(time, GAME_BLOCK_MINUTES)))
        warnings.push(`indisponibil ${hoursLabel(u.start_time, u.end_time)}${u.note ? `: ${u.note}` : ""}`);
    }
    const thisStart = new Date(g.starts_at).getTime();
    for (const og of sameDay ?? []) {
      if (!og.game_officials.some((o) => o.user_id === uid && o.status !== "rejected")) continue;
      const at = isoToBucharest(og.starts_at).time;
      const sameGym = !!g.gym_id && og.gym_id === g.gym_id;
      const otherCity = og.gym?.city ?? "";
      const differentCity = !!thisCity && !!cityKey(otherCity) && cityKey(otherCity) !== thisCity;
      const minutesApart = Math.abs(new Date(og.starts_at).getTime() - thisStart) / 60000;
      if (sameGym) notes.push(`are meci la ${at} (aceeași sală)`);
      else if (differentCity) warnings.push(`meci în ${otherCity} la ${at}`);
      else if (minutesApart < GAME_BLOCK_MINUTES) warnings.push(`alt meci la ${at}, în altă sală`);
      else notes.push(`are meci la ${at} (altă sală)`);
    }
    return { warnings, notes };
  };

  const all: OfficialPosition[] = [...(referees ? REFEREE_POSITIONS : []), ...(table ? TABLE_POSITIONS : [])];
  return (
    <details id="nominalizari" className="mt-4 scroll-mt-24">
      <summary className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-court-orange-strong hover:bg-court-orange-strong-hover text-sm font-bold text-white">
        {referees && table ? "Nominalizează arbitri și oficiali" : referees ? "Nominalizează arbitri" : "Nominalizează oficiali de masă"}
      </summary>
      <Card className="mt-2 space-y-4">
        <p className="text-xs text-slate-500">
          Lista conține {g.gameRegion ? `persoanele din ${g.gameRegion}` : "persoanele din ambele regiuni"}. ⚠️ =
          indisponibil, nominalizat în aceeași zi în alt oraș, sau într-o altă sală la mai puțin de 1 h 30 min distanță.
          Meciurile din aceeași sală nu blochează.
        </p>
        <ActionForm action={saveNominations} className="space-y-4">
          <input type="hidden" name="game_id" value={g.id} />
          <div className="space-y-1 rounded-lg bg-slate-50 p-3">
            <label className="block text-sm font-medium text-slate-700" htmlFor="scoresheet">
              Foaie de joc
            </label>
            <select id="scoresheet" name="scoresheet" defaultValue={g.scoresheet ?? ""} className={inputClass}>
              <option value="">— nestabilit —</option>
              <option value="manual">{SCORESHEET_LABEL.manual}</option>
              <option value="dss">{SCORESHEET_LABEL.dss}</option>
            </select>
            <p className="text-xs text-slate-500">La foaia digitală, scorerul trebuie să știe DSS.</p>
          </div>
        {all.map((pos) => {
          const isRef = (REFEREE_POSITIONS as readonly string[]).includes(pos);
          const current = g.nominations.find((n) => n.position === pos);
          const people = regionPeople.filter((p) => (isRef ? p.is_referee : p.is_table_official));
          // keep the current nominee selectable even if no longer in the list (e.g. region changed)
          if (current && !people.some((p) => p.id === current.user_id)) {
            people.push({
              id: current.user_id,
              full_name: current.name,
              region: null,
              is_referee: isRef,
              is_table_official: !isRef,
              city: null,
              table_skills: [],
            });
          }
          const skill = skillForPosition(pos, g.scoresheet);
          const options = people.map((p) => {
            const { warnings: w, notes } = check(p.id!);
            // only flag missing skills for officials who declared their skills
            const skills = p.table_skills ?? [];
            if (skill && skills.length > 0 && !skills.includes(skill)) w.push(`nu face: ${TABLE_SKILL_LABEL[skill]}`);
            return {
              id: p.id!,
              name: p.full_name ?? "",
              city: p.city ?? "",
              warnings: w,
              notes,
              skilled: !!skill && skills.includes(skill),
            };
          });
          return (
            <div key={pos} className="space-y-1">
              <div className="text-sm font-medium text-slate-700">
                {POSITION_LABEL[pos]}
                {current && (
                  <span className="ml-2 align-middle">
                    <Badge tone={NOMINATION_STATUS[current.status].tone}>{NOMINATION_STATUS[current.status].label}</Badge>
                  </span>
                )}
              </div>
              <OfficialCombobox
                name={`user_id__${pos}`}
                label={POSITION_LABEL[pos]}
                options={options}
                defaultId={current?.user_id}
              />
            </div>
          );
        })}
          <div className="sticky bottom-20 z-10 -mx-4 bg-white/95 px-4 py-2 backdrop-blur lg:bottom-0">
            <SubmitButton>Salvează nominalizările</SubmitButton>
          </div>
        </ActionForm>
      </Card>
    </details>
  );
}

/** The players each team put on the scoresheet; editable until the scorer starts the game. */
async function RosterSection({
  g,
  viewer,
}: {
  g: G;
  viewer: { isAdmin: boolean; isGameOfficial: boolean; teamIds: Set<string> };
}) {
  const sides = [g.home, g.away].filter(
    (t): t is NonNullable<G["home"]> => !!t && (viewer.isAdmin || viewer.isGameOfficial || viewer.teamIds.has(t.id)),
  );
  if (!sides.length) return null;
  const supabase = await createSupabaseServer();
  const [{ data: rows }, { data: staff }] = await Promise.all([
    supabase
      .from("game_rosters")
      .select(
        "team_id, player_id, jersey_number, is_captain, is_starter, player:players(first_name, last_name, medical_valid_until, frb_licence, frb_licence_file, frb_licence_valid_until)",
      )
      .eq("game_id", g.id),
    supabase.from("game_team_staff").select("team_id, head_coach, assistant_coach").eq("game_id", g.id),
  ]);
  const started = !!g.scoresheet_started_at;
  const gameDay = new Date(g.starts_at);
  const { data: sheet } = await supabase.from("scoresheets").select("id").eq("game_id", g.id).maybeSingle();
  const signed = new Set<string>();
  await Promise.all(
    sides.map(async (t) => {
      const { data } = await supabase.rpc("roster_signed", { p_game_id: g.id, p_team_id: t.id });
      if (data) signed.add(t.id);
    }),
  );

  return (
    <>
      <SectionTitle>Jucători pe foaia de joc</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        {sides.map((t) => {
          const list = sortByJersey((rows ?? []).filter((r) => r.team_id === t.id && r.player));
          const st = (staff ?? []).find((s) => s.team_id === t.id);
          const isSigned = signed.has(t.id);
          const canEdit =
            viewer.isAdmin || viewer.isGameOfficial || (!started && !isSigned && viewer.teamIds.has(t.id));
          const noMedical = list.filter((r) => !medicalStatus(r.player!.medical_valid_until, gameDay).ok).length;
          // national games: the FRB licence is what the table checks
          const national = g.competition === "national";
          const noFrb = national ? list.filter((r) => !frbLicenceStatus(r.player!, gameDay).ok).length : 0;
          return (
            <Card key={t.id}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{t.name}</span>
                <span className="flex gap-1">
                  {isSigned && <Badge tone="green">✍️ semnată</Badge>}
                  <Badge tone={list.length ? "green" : "amber"}>{list.length} / 12</Badge>
                </span>
              </div>
              {list.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Lista nu a fost completată.</p>
              ) : (
                <ol className="mt-2 space-y-0.5 text-sm">
                  {list.map((r) => (
                    <li key={r.jersey_number} className="flex gap-2">
                      <span className="w-6 text-right font-mono font-semibold">{r.jersey_number}</span>
                      <span>
                        {fullName(r.player!)}
                        {r.is_captain && <span className="ml-1 font-bold text-brand-700">(C)</span>}
                        {r.is_starter && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] text-sky-800">start</span>}
                        {r.player!.frb_licence_file && (
                          <a
                            href={`/jucatori/${r.player_id}/legitimatie`}
                            target="_blank"
                            aria-label={`Legitimația FRB: ${fullName(r.player!)}`}
                            className="ml-1 text-xs text-brand-700 underline"
                          >
                            legitimație
                          </a>
                        )}
                        {national && <FrbMark p={r.player!} on={gameDay} />}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              {st?.head_coach && (
                <p className="mt-2 text-xs text-slate-500">
                  Antrenor: {st.head_coach}
                  {st.assistant_coach && ` · Secund: ${st.assistant_coach}`}
                </p>
              )}
              {noFrb > 0 && (
                <p className="mt-2 text-xs text-red-700">⚠️ {noFrb} fără legitimație FRB valabilă la data meciului</p>
              )}
              {noMedical > 0 && (
                <p className="mt-2 text-xs text-amber-700">⚠️ {noMedical} fără viză medicală valabilă la data meciului</p>
              )}
              {list.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                  <a href={`/meci/${g.id}/jucatori/${t.id}/pdf`} className="text-brand-700 underline">
                    Descarcă lista (PDF)
                  </a>
                  <Link href={`/meci/${g.id}/legitimatii/${t.id}`} className="text-brand-700 underline">
                    🪪 Legitimațiile listei
                  </Link>
                </div>
              )}
              {sheet ? (
                <p className="mt-2 text-xs text-slate-500">
                  Foaia de joc a fost deschisă: lista oficială este pe foaie
                  {(viewer.isAdmin || viewer.isGameOfficial) && (
                    <>
                      {" "}
                      (<Link href={`/foaie/${sheet.id}/echipe`} className="underline">modifică pe foaie</Link>)
                    </>
                  )}
                  .
                </p>
              ) : canEdit ? (
                <div className="mt-3">
                  <LinkButton href={`/meci/${g.id}/jucatori/${t.id}`} variant="secondary" full>
                    {list.length ? "Modifică lista" : "Alege jucătorii"}
                  </LinkButton>
                </div>
              ) : isSigned && viewer.teamIds.has(t.id) ? (
                <div className="mt-3">
                  <LinkButton href={`/meci/${g.id}/jucatori/${t.id}`} variant="secondary" full>
                    Vezi lista semnată
                  </LinkButton>
                </div>
              ) : (
                started && <p className="mt-2 text-xs text-slate-500">Meciul a început; lista se modifică doar de oficiali.</p>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}

/**
 * Digital scoresheet card. Officials (and admins): check both lists, set the quarter
 * length and start the game; then continue the sheet. Coaches / club managers of the
 * two teams: follow it live and download it.
 */
async function SheetCard({ g, keeper }: { g: G; keeper: boolean }) {
  const supabase = await createSupabaseServer();
  const [{ data: sheet }, { data: rosters }] = await Promise.all([
    supabase.from("scoresheets").select("id, status").eq("game_id", g.id).maybeSingle(),
    keeper ? supabase.from("game_rosters").select("team_id, is_starter").eq("game_id", g.id) : Promise.resolve({ data: [] }),
  ]);
  if (!sheet && !keeper) return null;
  const sides = [g.home, g.away].filter((t): t is NonNullable<G["home"]> => !!t);
  return (
    <Card className="mt-4 border-brand-300">
      <div className="text-xs font-semibold uppercase text-brand-700">Foaia de joc digitală</div>
      {sheet ? (
        <>
          <p className="mt-1 text-sm text-slate-600">
            {sheet.status === "ended" ? "Meciul a fost încheiat pe foaia digitală." : "Meciul este în desfășurare pe foaia digitală."}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {keeper ? (
              <LinkButton href={`/foaie/${sheet.id}`} full>
                {sheet.status === "ended" ? "Deschide foaia de joc" : "Continuă foaia de joc"}
              </LinkButton>
            ) : (
              <LinkButton href={`/foaie/${sheet.id}/live`} full>
                {sheet.status === "ended" ? "Vezi foaia de joc" : "Urmărește foaia live"}
              </LinkButton>
            )}
            <a href={`/foaie/${sheet.id}/pdf`} className={buttonClass("secondary", true)}>
              Descarcă foaia (PDF)
            </a>
            <LinkButton href={`/foaie/${sheet.id}/semnaturi`} variant="secondary" full>
              ✍️ Semnături
            </LinkButton>
          </div>
        </>
      ) : (
        <ActionForm
          action={openGameSheet}
          className="mt-2 space-y-3"
          confirm="Începeți meciul? Listele echipelor (12 jucători și cei 5 de start) trec pe foaia de joc, iar antrenorii nu le mai pot modifica."
        >
          <input type="hidden" name="game_id" value={g.id} />
          <div className="space-y-1">
            {sides.map((t) => {
              const list = (rosters ?? []).filter((r) => r.team_id === t.id);
              const st = list.filter((r) => r.is_starter).length;
              return (
                <div key={t.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">
                    {t.name}: <strong>{list.length}</strong> jucători ·{" "}
                    <span className={st === 5 ? "text-emerald-700" : "text-amber-700"}>start {st}/5</span>
                  </span>
                  <Link href={`/meci/${g.id}/jucatori/${t.id}`} className="shrink-0 py-1 text-brand-700 underline">
                    Lista
                  </Link>
                </div>
              );
            })}
          </div>
          <Field label="Durata unui sfert (minute)" hint="Prelungirile au 5 minute.">
            <input name="period_minutes" type="number" min={1} max={20} defaultValue={10} inputMode="numeric" className={inputClass} />
          </Field>
          <SubmitButton>Începe meciul</SubmitButton>
          <p className="text-xs text-slate-500">
            Până la început, antrenorii își pot modifica lista și cei 5 de start. Jucătorii care lipsesc se pot adăuga și pe foaie
            (doar nume și număr).
          </p>
        </ActionForm>
      )}
    </Card>
  );
}

/** For the game's officials (and admins): the coaches of both teams with their licence and carnet. */
async function CoachDocsSection({ g }: { g: G }) {
  const teams = [g.home, g.away].filter((t): t is NonNullable<typeof t> => !!t);
  if (!teams.length) return null;
  const supabase = await createSupabaseServer();
  const { data: coaches } = await supabase.from("team_coaches").select("team_id, user_id").in("team_id", teams.map((t) => t.id));
  const ids = [...new Set((coaches ?? []).map((c) => c.user_id))];
  if (!ids.length) return null;
  const [names, docs] = await Promise.all([getNames(ids), loadCoachDocuments(ids)]);
  return (
    <>
      <SectionTitle>Antrenori (licențe)</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map((t) => {
          const mine = (coaches ?? []).filter((c) => c.team_id === t.id);
          return (
            <Card key={t.id} className="space-y-3">
              <span className="font-semibold">{t.name}</span>
              {mine.length === 0 ? (
                <p className="text-sm text-slate-500">Niciun antrenor înregistrat în platformă.</p>
              ) : (
                mine.map((c) =>
                  docs.get(c.user_id) ? (
                    <CoachDocumentsView key={c.user_id} userId={c.user_id} docs={docs.get(c.user_id)!} name={names.get(c.user_id) || "—"} />
                  ) : null,
                )
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}

/** Licence number and whether the FRB licence is valid on the game day (national games). */
function FrbMark({
  p,
  on,
}: {
  p: { frb_licence: string | null; frb_licence_file: string | null; frb_licence_valid_until: string | null };
  on: Date;
}) {
  const st = frbLicenceStatus(p, on);
  const cls = st.ok ? "bg-emerald-50 text-emerald-800" : st.tone === "red" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-800";
  const text = st.ok
    ? `${p.frb_licence ? `${p.frb_licence} · ` : ""}valabilă până la ${formatDay(p.frb_licence_valid_until!)}`
    : !p.frb_licence_file
      ? "fără legitimație"
      : !p.frb_licence_valid_until
        ? "legitimație fără dată"
        : `legitimație expirată ${formatDay(p.frb_licence_valid_until)}`;
  return <span className={`ml-1 rounded px-1 text-[10px] font-medium ${cls}`} title={st.label}>{text}</span>;
}

/** Link of the live stream (YouTube): shown to everyone, editable by the game's people. */
function StreamCard({ g, canEdit }: { g: { id: string; stream_url: string | null }; canEdit: boolean }) {
  if (!g.stream_url && !canEdit) return null;
  return (
    <Card className="mt-4">
      <div className="text-xs font-semibold uppercase text-slate-500">📺 Transmisiune live</div>
      {g.stream_url ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <a href={g.stream_url} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">
            Urmărește pe {streamSite(g.stream_url)} ↗
          </a>
          <Link href={`/joc/${g.id}`} className="text-slate-500 underline">
            pagina publică a meciului
          </Link>
        </div>
      ) : (
        <p className="mt-1 text-sm text-slate-500">Nu este adăugat niciun link.</p>
      )}
      {canEdit && (
        <ActionForm action={setGameStream} className="mt-3 space-y-2">
          <input type="hidden" name="game_id" value={g.id} />
          <Field label="Link YouTube (sau altă platformă)">
            <input
              name="stream_url"
              type="text"
              inputMode="url"
              defaultValue={g.stream_url ?? ""}
              placeholder="https://www.youtube.com/live/…"
              className={inputClass}
            />
          </Field>
          <p className="text-xs text-slate-500">
            Apare pe site la meci, iar dacă e un link YouTube, transmisiunea se vede direct în pagina meciului.
          </p>
          <div className="flex flex-wrap gap-2">
            <SubmitButton>Salvează linkul</SubmitButton>
            {g.stream_url && (
              <button name="remove" value="1" className={buttonClass("secondary")}>
                Șterge linkul
              </button>
            )}
          </div>
        </ActionForm>
      )}
    </Card>
  );
}
