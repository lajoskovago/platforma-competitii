import { ActionForm, SubmitButton } from "@/components/action-form";
import { CoachDocumentsEditor } from "@/components/coach-documents";
import { Card, Field, LinkButton, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { OfficialFields } from "@/components/official-fields";
import { PushToggle } from "@/components/push-toggle";
import { loadCoachDocuments } from "@/lib/coach-documents";
import { signOut } from "../../login/actions";
import { deleteMyAccount, updateMyProfile } from "./actions";
import Link from "next/link";
import { formatLegalDate } from "@/lib/legal";

export default async function AccountPage() {
  const user = await requireUser();
  // coaches (and club managers, who often coach too) keep their licence and carnet here
  const isCoach = user.teamIds.size > 0 || user.managedClubIds.length > 0;
  const docs = isCoach ? (await loadCoachDocuments([user.id])).get(user.id) : undefined;
  return (
    <>
      <PageTitle sub={user.email}>Contul meu</PageTitle>
      <Card>
        <ActionForm action={updateMyProfile}>
          <Field label="Nume și prenume">
            <input name="full_name" defaultValue={user.fullName} required className={inputClass} />
          </Field>
          <Field label="Telefon" hint="Vizibil pentru ceilalți antrenori din grupele dvs.">
            <input name="phone" type="tel" defaultValue={user.phone ?? ""} className={inputClass} />
          </Field>
          {user.isOfficial && (
            <OfficialFields city={user.city} skills={user.tableSkills} cityRequired showSkills={user.isTableOfficial} />
          )}
          <SubmitButton>Salvează</SubmitButton>
        </ActionForm>
      </Card>
      {docs && (
        <>
          <SectionTitle>Documentele mele de antrenor</SectionTitle>
          <p className="mb-2 text-sm text-slate-600">
            Licența (față și verso) și carnetul de antrenor. Le văd administratorii, managerii clubului și arbitrii /
            oficialii de masă ai meciurilor echipelor dvs.
          </p>
          <CoachDocumentsEditor userId={user.id} docs={docs} />
        </>
      )}
      {(user.isOfficial || user.isAdmin || user.teamIds.size > 0 || user.managedClubIds.length > 0) && (
        <div id="notificari" className="mt-4 scroll-mt-20">
          <PushToggle forCoach={!user.isOfficial && !user.isAdmin} />
        </div>
      )}
      <div className="mt-4">
        <LinkButton href="/seteaza-parola" variant="secondary" full>
          Schimbă parola
        </LinkButton>
      </div>
      <form action={signOut} className="mt-3">
        <button className="min-h-11 w-full rounded-lg border border-navy bg-surface text-navy hover:bg-subtle-fill px-4 text-sm font-semibold">
          Ieșire din cont
        </button>
      </form>

      <SectionTitle>Date personale</SectionTitle>
      <Card>
        <p className="text-sm text-slate-600">
          Ați acceptat Termenii și Politica de confidențialitate
          {user.termsVersion ? ` (versiunea din ${formatLegalDate(user.termsVersion)})` : ""}.{" "}
          <Link href="/confidentialitate" className="font-semibold text-brand-700 underline">
            Politica de confidențialitate
          </Link>{" "}
          ·{" "}
          <Link href="/termeni" className="font-semibold text-brand-700 underline">
            Termenii
          </Link>
        </p>
        <details className="mt-3 border-t border-slate-100 pt-3">
          <summary className="cursor-pointer text-sm font-semibold text-red-700">Șterge-mi contul</summary>
          <p className="mt-2 text-sm text-slate-600">
            Se șterg contul, datele de profil, documentele de antrenor și asocierile cu cluburile și echipele. Jucătorii
            adăugați de dvs. rămân la club. Semnăturile de pe foile de joc finalizate rămân, ca parte a documentului
            oficial al meciului. Pentru arbitri și oficiali cu nominalizări sau decont, cererea ajunge la
            administratorul platformei, pentru că aceste date trebuie păstrate.
          </p>
          <ActionForm action={deleteMyAccount} confirm="Sigur ștergeți contul? Operația nu se poate anula.">
            <Field label="Scrieți STERGE pentru a confirma">
              <input name="confirm" autoComplete="off" required className={inputClass} />
            </Field>
            <SubmitButton variant="danger">Șterge definitiv contul</SubmitButton>
          </ActionForm>
        </details>
      </Card>
    </>
  );
}
