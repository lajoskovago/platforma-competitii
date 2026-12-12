import { ActionForm, SubmitButton } from "@/components/action-form";
import { CoachDocumentsEditor } from "@/components/coach-documents";
import { Card, Field, LinkButton, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { OfficialFields } from "@/components/official-fields";
import { PushToggle } from "@/components/push-toggle";
import { loadCoachDocuments } from "@/lib/coach-documents";
import { signOut } from "../../login/actions";
import { updateMyProfile } from "./actions";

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
      {user.isOfficial && (
        <div className="mt-4">
          <PushToggle />
        </div>
      )}
      <div className="mt-4">
        <LinkButton href="/seteaza-parola" variant="secondary" full>
          Schimbă parola
        </LinkButton>
      </div>
      <form action={signOut} className="mt-3">
        <button className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700">
          Ieșire din cont
        </button>
      </form>
    </>
  );
}
