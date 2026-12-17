import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { TeamSelect } from "@/components/team-select";
import { UserRoleFields } from "@/components/user-role-fields";
import { CoachDocumentsView } from "@/components/coach-documents";
import { ROLE_LABEL, requireUserManager } from "@/lib/auth";
import { ORG_ROLE_LABEL } from "@/lib/roles";
import { loadCoachDocuments } from "@/lib/coach-documents";
import { formatDateTime } from "@/lib/format";
import { startImpersonation } from "../../../impersonare/actions";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import {
  assignClub,
  assignTeam,
  deleteUser,
  resendInvite,
  unassignClub,
  unassignTeam,
  updateUser,
} from "../../actions";

export default async function AdminUserPage({ params }: PageProps<"/admin/utilizatori/[id]">) {
  const { id } = await params;
  const me = await requireUserManager();
  const supabase = await createSupabaseServer();

  const [{ data: profile }, { data: myTeams }, { data: myClubs }, { data: teams }, { data: clubs }, { data: authUser }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
      supabase.from("team_coaches").select("team:teams(id, name, category:categories(code, scope))").eq("user_id", id),
      supabase.from("club_managers").select("club:clubs(id, name)").eq("user_id", id),
      supabase
        .from("teams")
        .select("id, name, category:categories(code, name, sort_order, scope)")
        .order("name"),
      supabase.from("clubs").select("id, name").order("name"),
      createSupabaseAdmin().auth.admin.getUserById(id),
    ]);
  const { data: orgRoles } = await createSupabaseAdmin()
    .from("organiser_roles")
    .select("organiser, role, city")
    .eq("user_id", id)
    .order("organiser");
  if (!profile) notFound();
  const { data: impLog } = me.isMaster
    ? await supabase
        .from("impersonation_log")
        .select("id, started_at, ended_at, admin_email")
        .eq("target_id", id)
        .order("started_at", { ascending: false })
        .limit(20)
    : { data: [] };

  const assignedTeamIds = new Set((myTeams ?? []).map((t) => t.team?.id));
  const coachDocs = (myTeams ?? []).length || (myClubs ?? []).length ? (await loadCoachDocuments([id])).get(id) : undefined;
  const assignedClubIds = new Set((myClubs ?? []).map((c) => c.club?.id));
  const freeTeams = (teams ?? []).filter((t) => !assignedTeamIds.has(t.id));
  const active = !!authUser?.user?.last_sign_in_at;
  // only the owner edits the owner (also enforced in the DB)
  const canEdit = me.isMaster || profile.role === "user";

  return (
    <>
      <PageTitle
        back="/admin/utilizatori"
        sub={
          <span className="flex flex-wrap items-center gap-2">
            {profile.email}
            {profile.role === "master_admin" && <Badge tone="blue">{ROLE_LABEL[profile.role]}</Badge>}
            {active ? <Badge tone="green">activ</Badge> : <Badge tone="amber">invitat – nu s-a conectat încă</Badge>}
          </span>
        }
      >
        {profile.full_name || profile.email}
      </PageTitle>

      <SectionTitle>Roluri</SectionTitle>
      <Card className="space-y-2 text-sm">
        {(orgRoles ?? []).length === 0 ? (
          <p className="text-slate-500">Niciun rol de administrare sau nominalizare.</p>
        ) : (
          <ul className="space-y-1">
            {(orgRoles ?? []).map((r) => (
              <li key={r.organiser + r.role}>
                <strong>{r.organiser}</strong> · {ORG_ROLE_LABEL[r.role]}
                {r.city && <> · doar {r.city}</>}
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/roluri" className="inline-block font-semibold text-brand-700 underline">
          Oameni și roluri →
        </Link>
      </Card>

      <SectionTitle>Echipe antrenate</SectionTitle>
      <Card className="space-y-3">
        {(myTeams ?? []).length === 0 && <p className="text-sm text-slate-500">Nicio echipă asociată.</p>}
        {(myTeams ?? []).map(({ team }) =>
          team ? (
            <div key={team.id} className="flex items-center justify-between gap-2">
              <span className="text-sm">
                <span className="text-xs font-semibold text-brand-700">
                  {team.category?.scope === "national" ? "Național " : ""}
                  {team.category?.code}
                </span>{" "}
                {team.name}
              </span>
              <ActionForm action={unassignTeam} className="">
                <input type="hidden" name="team_id" value={team.id} />
                <input type="hidden" name="user_id" value={id} />
                <SubmitButton variant="danger" full={false}>
                  Elimină
                </SubmitButton>
              </ActionForm>
            </div>
          ) : null,
        )}
        <ActionForm action={assignTeam} className="space-y-2 border-t border-slate-100 pt-3">
          <input type="hidden" name="user_id" value={id} />
          <TeamSelect name="team_id" teams={freeTeams} placeholder="Alegeți echipa…" required />
          <SubmitButton variant="secondary">+ Asociază echipa</SubmitButton>
        </ActionForm>
      </Card>

      {coachDocs && (
        <>
          <SectionTitle>Documente de antrenor</SectionTitle>
          <Card>
            <CoachDocumentsView userId={id} docs={coachDocs} />
          </Card>
        </>
      )}

      <SectionTitle>Responsabil de club (vede toate echipele clubului)</SectionTitle>
      <Card className="space-y-3">
        {(myClubs ?? []).length === 0 && <p className="text-sm text-slate-500">Niciun club.</p>}
        {(myClubs ?? []).map(({ club }) =>
          club ? (
            <div key={club.id} className="flex items-center justify-between gap-2">
              <span className="text-sm">🏢 {club.name}</span>
              <ActionForm action={unassignClub} className="">
                <input type="hidden" name="club_id" value={club.id} />
                <input type="hidden" name="user_id" value={id} />
                <SubmitButton variant="danger" full={false}>
                  Elimină
                </SubmitButton>
              </ActionForm>
            </div>
          ) : null,
        )}
        <ActionForm action={assignClub} className="space-y-2 border-t border-slate-100 pt-3">
          <input type="hidden" name="user_id" value={id} />
          <select name="club_id" required defaultValue="" className={inputClass}>
            <option value="" disabled>
              Alegeți clubul…
            </option>
            {(clubs ?? [])
              .filter((c) => !assignedClubIds.has(c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <SubmitButton variant="secondary">+ Asociază clubul</SubmitButton>
        </ActionForm>
      </Card>

      <SectionTitle>Date cont</SectionTitle>
      {canEdit ? (
        <Card>
          <ActionForm action={updateUser}>
            <input type="hidden" name="user_id" value={id} />
            <Field label="Nume și prenume">
              <input name="full_name" defaultValue={profile.full_name} className={inputClass} />
            </Field>
            <Field label="Telefon">
              <input name="phone" type="tel" defaultValue={profile.phone ?? ""} className={inputClass} />
            </Field>
            <UserRoleFields isMaster={me.isMaster} defaults={profile} />
            <SubmitButton>Salvează</SubmitButton>
          </ActionForm>
        </Card>
      ) : (
        <p className="text-sm text-slate-500">Doar administratorul principal poate modifica un administrator.</p>
      )}

      {me.isMaster && profile.role !== "master_admin" && profile.id !== me.id && (
        <>
          <SectionTitle>Suport</SectionTitle>
          <Card className="space-y-3">
            <p className="text-sm text-slate-600">
              Intrați în cont ca acest utilizator pentru a vedea exact ce vede el. Orice acțiune se face în numele lui și
              este înregistrată în jurnal.
            </p>
            <ActionForm action={startImpersonation} confirm={`Intrați în contul lui ${profile.full_name || profile.email}?`}>
              <input type="hidden" name="user_id" value={id} />
              <SubmitButton variant="secondary">👤 Intră în cont ca acest utilizator</SubmitButton>
            </ActionForm>
            {(impLog ?? []).length > 0 && (
              <details>
                <summary className="cursor-pointer py-1 text-sm text-slate-500">Istoric ({impLog!.length})</summary>
                <ul className="mt-1 space-y-1 text-xs text-slate-600">
                  {impLog!.map((l) => (
                    <li key={l.id}>
                      {formatDateTime(l.started_at)}
                      {l.ended_at ? ` – ${formatDateTime(l.ended_at)}` : " (nefinalizat)"} · {l.admin_email}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Card>
        </>
      )}

      <div className="mt-4 space-y-2">
        <ActionForm action={resendInvite}>
          <input type="hidden" name="user_id" value={id} />
          <input type="hidden" name="email" value={profile.email} />
          <SubmitButton variant="secondary">
            {active ? "Trimite email de resetare a parolei" : "Retrimite invitația"}
          </SubmitButton>
        </ActionForm>
        {canEdit && (
        <ActionForm action={deleteUser} confirm="Ștergeți definitiv acest cont?">
          <input type="hidden" name="user_id" value={id} />
          <SubmitButton variant="danger">Șterge contul</SubmitButton>
        </ActionForm>
        )}
      </div>
    </>
  );
}
