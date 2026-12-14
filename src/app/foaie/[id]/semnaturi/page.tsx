import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, PageTitle, SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { sortPlayers } from "@/lib/scoresheet";
import { SIGN_ROLE_LABEL, SIGN_ROLES, type SignRole } from "@/lib/sheet-signatures";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { setSheetDoctor, unsignSheet } from "../../actions";
import { OfficialNameForm } from "./official-name-form";
import { SignaturePad } from "./signature-pad";
import { StampCapture } from "./stamp-capture";

export const metadata: Metadata = { title: "Semnături – foaia de joc" };

const COACH_ROLES: SignRole[] = ["coach_home", "coach_away"];

/**
 * Signatures of the scoresheet: coaches sign their list and starting five before the game,
 * the table officials and referees sign after it ends. Everyone signs from their own account.
 */
export default async function SheetSignaturesPage({ params }: PageProps<"/foaie/[id]/semnaturi">) {
  const { id } = await params;
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { data: canView } = await supabase.rpc("can_view_sheet", {
    p_sheet_id: id,
  });
  if (!canView) notFound();

  const [
    { data: sheet },
    { data: players },
    { data: signatures },
    { data: myRoles },
    { data: canKeep },
    { data: typed },
  ] = await Promise.all([
    supabase.from("scoresheets").select("*").eq("id", id).single(),
    supabase.from("sheet_players").select("*").eq("sheet_id", id),
    supabase.from("sheet_signatures").select("role, name, image, signed_at, user_id").eq("sheet_id", id),
    supabase.rpc("sheet_sign_roles", { p_sheet_id: id }),
    supabase.rpc("can_keep_sheet", { p_sheet_id: id }),
    // practice sheets and regions without nominations: the officials' names are typed on the sheet
    supabase.rpc("sheet_typed_officials", { p_sheet_id: id }),
  ]);
  if (!sheet) notFound();

  const ended = sheet.status === "ended";
  // the account each signature was taken on (the scorer's phone can take everyone's signature)
  const signerIds = [...new Set((signatures ?? []).map((s) => s.user_id).filter((x): x is string => !!x))];
  const { data: signers } = signerIds.length
    ? await createSupabaseAdmin().from("profiles").select("id, full_name").in("id", signerIds)
    : { data: [] };
  const accountName = (uid: string | null) => signers?.find((p) => p.id === uid)?.full_name ?? "";
  const mine = new Set(myRoles ?? []);
  const sigOf = (r: SignRole) => (signatures ?? []).find((s) => s.role === r);
  // real games: only the positions someone is nominated to (access checked above);
  // practice sheets: every position, so the officials can try it out
  let nominated: Set<string> | null = null;
  if (sheet.game_id && !typed) {
    const { data: noms } = await createSupabaseAdmin()
      .from("game_officials")
      .select("position")
      .eq("game_id", sheet.game_id)
      .neq("status", "rejected");
    nominated = new Set((noms ?? []).map((n) => n.position as string));
  }
  // coaches always; officials once the game is over (or if someone already signed)
  // typed sheets: every position, so names can be filled in before or after the game
  const typedNames = (typed ? (sheet.official_names ?? {}) : {}) as Record<string, string>;
  const roles = SIGN_ROLES.filter(
    (r) =>
      r !== "doctor" &&
      (COACH_ROLES.includes(r) || (typed ? true : (ended || sigOf(r)) && (!nominated || nominated.has(r)))),
  );
  const doctorSig = sigOf("doctor");
  const showDoctor = !!canKeep || !!sheet.doctor_stamp || !!sheet.doctor_name || !!doctorSig;
  const doctorSection = showDoctor ? (
    <>
      <SectionTitle>Medic</SectionTitle>
      <Card className="mb-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">Medicul prezent la meci</span>
          {sheet.doctor_stamp && doctorSig ? (
            <Badge tone="green">Ștampilă și semnătură</Badge>
          ) : (
            <Badge tone="amber">
              {sheet.doctor_stamp ? "Lipsește semnătura" : doctorSig ? "Lipsește ștampila" : "Necompletat"}
            </Badge>
          )}
        </div>
        {canKeep ? (
          <ActionForm action={setSheetDoctor} className="mt-2 space-y-2">
            <input type="hidden" name="sheet_id" value={id} />
            <input
              name="name"
              defaultValue={sheet.doctor_name ?? ""}
              maxLength={80}
              placeholder="Numele medicului (opțional)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <SubmitButton variant="secondary">Salvează numele</SubmitButton>
          </ActionForm>
        ) : (
          sheet.doctor_name && <p className="mt-1 text-sm">{sheet.doctor_name}</p>
        )}

        <div className="mt-3 text-sm font-semibold">Ștampila</div>
        {sheet.doctor_stamp ? (
          <div className="mt-1 flex items-center justify-between gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- small data URL */}
            <img src={sheet.doctor_stamp} alt="Ștampila medicului" className="h-24 max-w-[60%] object-contain" />
            {canKeep && (
              <ActionForm action={setSheetDoctor} confirm="Ștergeți ștampila?">
                <input type="hidden" name="sheet_id" value={id} />
                <input type="hidden" name="remove_stamp" value="1" />
                <SubmitButton variant="secondary">Șterge</SubmitButton>
              </ActionForm>
            )}
          </div>
        ) : (
          canKeep && (
            <p className="mt-1 text-xs text-slate-500">
              Medicul pune ștampila pe o foaie albă; fotografiați-o, iar aplicația elimină fundalul și o pune pe foaia
              de joc.
            </p>
          )
        )}
        {canKeep && <StampCapture sheetId={id} />}

        <div className="mt-4 text-sm font-semibold">Semnătura</div>
        {doctorSig && (
          <div className="mt-1 flex items-end justify-between gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- small data URL */}
            <img
              src={doctorSig.image}
              alt={`Semnătura: ${doctorSig.name}`}
              className="h-14 max-w-[60%] object-contain"
            />
            <span className="text-right text-xs text-slate-500">
              {doctorSig.name}
              <br />
              {formatDateTime(doctorSig.signed_at)}
            </span>
          </div>
        )}
        {mine.has("doctor") && (
          <div className="mt-2">
            <p className="mb-2 text-xs text-slate-500">Medicul semnează aici, pe acest telefon.</p>
            <SignaturePad sheetId={id} role="doctor" label={SIGN_ROLE_LABEL.doctor} />
          </div>
        )}
        {doctorSig && canKeep && (
          <ActionForm action={unsignSheet} confirm="Retrageți semnătura medicului?" className="mt-2">
            <input type="hidden" name="sheet_id" value={id} />
            <input type="hidden" name="role" value="doctor" />
            <SubmitButton variant="secondary">Retrage semnătura</SubmitButton>
          </ActionForm>
        )}
      </Card>
    </>
  ) : null;
  const back = canKeep ? `/foaie/${id}` : `/foaie/${id}/live`;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 pb-16">
      <PageTitle sub={`${sheet.home_name} – ${sheet.away_name}${sheet.is_practice ? " · meci de test" : ""}`}>
        Semnături
      </PageTitle>
      <Link href={back} className="mb-3 inline-block py-1 text-sm text-slate-500">
        ← Înapoi la foaia de joc
      </Link>
      <p className="mb-1 text-sm text-slate-600">
        {ended
          ? "Meciul s-a încheiat: oficialii de masă și arbitrii semnează foaia, fiecare pe rândul său – din contul propriu sau pe telefonul scorerului."
          : "Înainte de joc: fiecare antrenor semnează lista echipei și cei 5 de start – din contul propriu sau pe telefonul scorerului."}
      </p>
      <p className="mb-4 text-xs text-slate-500">
        Dacă lista unei echipe se modifică după semnare, semnătura antrenorului se șterge. Dacă foaia se corectează după
        final, semnăturile oficialilor se șterg. În ambele cazuri se semnează din nou.
      </p>

      {roles.map((r, i) => {
        const sig = sigOf(r);
        const canSign = mine.has(r);
        const side = r === "coach_home" ? "home" : r === "coach_away" ? "away" : null;
        const firstOfficial = !COACH_ROLES.includes(r) && (i === 0 || COACH_ROLES.includes(roles[i - 1]));
        return (
          <div key={r}>
            {i === 0 && <SectionTitle>Antrenori</SectionTitle>}
            {firstOfficial && doctorSection}
            {firstOfficial && <SectionTitle>Oficiali și arbitri</SectionTitle>}
            <Card className="mb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  {SIGN_ROLE_LABEL[r]}
                  {side && (
                    <span className="font-normal text-slate-500">
                      {" "}
                      · {side === "home" ? sheet.home_name : sheet.away_name}
                    </span>
                  )}
                </span>
                {sig ? <Badge tone="green">Semnat</Badge> : <Badge tone="amber">Nesemnat</Badge>}
              </div>
              {typed && !side && (
                <>
                  {canKeep ? (
                    <OfficialNameForm sheetId={id} role={r} current={typedNames[r] ?? ""} myName={user.fullName} />
                  ) : (
                    <p className="mt-1 text-sm">{typedNames[r] ?? <span className="text-slate-400">—</span>}</p>
                  )}
                </>
              )}
              {sig && (
                <div className="mt-2 flex items-end justify-between gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small data URL */}
                  <img src={sig.image} alt={`Semnătura: ${sig.name}`} className="h-14 max-w-[60%] object-contain" />
                  <span className="text-right text-xs text-slate-500">
                    {sig.name}
                    {accountName(sig.user_id) && accountName(sig.user_id) !== sig.name && (
                      <>
                        <br />
                        pe contul: {accountName(sig.user_id)}
                      </>
                    )}
                    <br />
                    {formatDateTime(sig.signed_at)}
                  </span>
                </div>
              )}

              {canSign && typed && !side && !typedNames[r] && (
                <p className="mt-2 text-xs text-slate-500">Completați numele înainte de a semna.</p>
              )}
              {canSign && side && (
                <TeamSummary
                  players={players ?? []}
                  side={side}
                  coach={sheet[`${side}_coach`]}
                  assistant={sheet[`${side}_assistant`]}
                />
              )}
              {canSign && (!typed || side || typedNames[r]) && (
                <div className="mt-3">
                  {canKeep && side && (
                    <p className="mb-2 text-xs text-slate-500">
                      Antrenorul poate semna din contul lui sau aici, pe telefonul dumneavoastră.
                    </p>
                  )}
                  {canKeep && !side && !sheet.is_practice && (
                    <p className="mb-2 text-xs text-slate-500">
                      Fiecare oficial poate semna din contul lui sau aici, pe acest telefon.
                    </p>
                  )}
                  {sig && (
                    <p className="mb-2 text-xs text-slate-500">
                      Puteți semna din nou; semnătura nouă o înlocuiește pe cea veche.
                    </p>
                  )}
                  <SignaturePad sheetId={id} role={r} label={SIGN_ROLE_LABEL[r]} />
                </div>
              )}
              {sig && (sig.user_id === user.id || user.isAdmin || canKeep) && (
                <ActionForm action={unsignSheet} confirm="Retrageți semnătura?" className="mt-2">
                  <input type="hidden" name="sheet_id" value={id} />
                  <input type="hidden" name="role" value={r} />
                  <SubmitButton variant="secondary">Retrage semnătura</SubmitButton>
                </ActionForm>
              )}
            </Card>
          </div>
        );
      })}
      {!roles.some((r) => !COACH_ROLES.includes(r)) && doctorSection}
      {!ended && (
        <p className="mt-2 text-sm text-slate-500">Oficialii și arbitrii semnează după încheierea meciului.</p>
      )}
      {typed && !sheet.is_practice && (
        <p className="mt-2 text-xs text-slate-500">
          În această regiune oficialii nu se nominalizează: treceți numele fiecărui arbitru și oficial de masă; după
          final, fiecare își semnează rândul (telefonul poate trece de la unul la altul). Schimbarea unui nume șterge
          semnătura acelui rând.
        </p>
      )}
      {ended && nominated && nominated.size === 0 && (
        <p className="mt-2 text-sm text-slate-500">Nu este nominalizat niciun oficial sau arbitru la acest meci.</p>
      )}
    </main>
  );
}

/** What the coach confirms: the team's players, numbers, captain, starting five and the coaches. */
function TeamSummary({
  players,
  side,
  coach,
  assistant,
}: {
  players: {
    side: string;
    jersey_number: string;
    name: string;
    is_captain: boolean;
    is_starter: boolean;
  }[];
  side: "home" | "away";
  coach: string | null;
  assistant: string | null;
}) {
  const list = sortPlayers(players.filter((p) => p.side === side));
  const starters = list.filter((p) => p.is_starter).length;
  return (
    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
      <div className="mb-1 font-semibold">Confirmați lista ({list.length} jucători)</div>
      <ol className="space-y-0.5">
        {list.map((p) => (
          <li key={p.jersey_number} className="flex gap-2">
            <span className="w-6 text-right font-mono font-semibold">{p.jersey_number}</span>
            <span>
              {p.name}
              {p.is_captain && <span className="ml-1 font-bold text-brand-700">(C)</span>}
              {p.is_starter && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] text-sky-800">start</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className={`mt-2 text-xs ${starters === 5 ? "text-slate-500" : "font-semibold text-amber-700"}`}>
        Cei 5 de start: {starters} / 5
        {starters !== 5 && " – cereți oficialilor să completeze startul înainte de a semna"}
      </p>
      {(coach || assistant) && (
        <p className="mt-1 text-xs text-slate-500">
          Antrenor: {coach ?? "—"}
          {assistant && ` · Secund: ${assistant}`}
        </p>
      )}
    </div>
  );
}
