import { ActionForm, SubmitButton } from "@/components/action-form";
import { PhotoFileInput } from "@/components/photo-file-input";
import { Badge, Card, Field, inputClass } from "@/components/ui";
import { addCoachDocumentFile, deleteCoachDocumentFile, saveCoachLicence } from "@/app/(app)/cont/document-actions";
import { COACH_DOC_LABEL, MAX_DOC_FILES, coachLicenceStatus, docFileUrl, type CoachDocFile, type CoachDocKind, type CoachDocs } from "@/lib/coach-documents";

const fileLabel = (f: CoachDocFile, i: number) => `${f.mime === "application/pdf" ? "PDF" : "Poză"} ${i + 1}`;

function FileLinks({ userId, files, canDelete }: { userId: string; files: CoachDocFile[]; canDelete?: boolean }) {
  if (!files.length) return <p className="text-sm text-slate-500">Niciun fișier încărcat.</p>;
  return (
    <ul className="space-y-1">
      {files.map((f, i) => (
        <li key={f.id} className="flex min-h-10 items-center justify-between gap-2 text-sm">
          <a href={docFileUrl(userId, f.id)} target="_blank" className="font-medium text-orange-700 underline">
            📄 {fileLabel(f, i)}
          </a>
          {canDelete && (
            <ActionForm action={deleteCoachDocumentFile} className="" confirm="Ștergeți acest fișier?">
              <input type="hidden" name="file_id" value={f.id} />
              <button className="min-h-9 rounded px-2 text-xs text-red-700 hover:bg-red-50">Șterge</button>
            </ActionForm>
          )}
        </li>
      ))}
    </ul>
  );
}

function AddFile({ kind, count }: { kind: CoachDocKind; count: number }) {
  if (count >= MAX_DOC_FILES) {
    return <p className="text-xs text-slate-500">Ați încărcat {MAX_DOC_FILES} fișiere (maximul). Ștergeți unul pentru a adăuga altul.</p>;
  }
  return (
    <ActionForm action={addCoachDocumentFile} resetOnSuccess className="space-y-2 border-t border-slate-100 pt-3">
      <input type="hidden" name="kind" value={kind} />
      <Field label={count ? "Adaugă încă un fișier (ex. verso)" : "Adaugă fișier (ex. față)"} hint="PDF sau poză; pozele se micșorează automat">
        <PhotoFileInput
          name="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:font-semibold"
        />
      </Field>
      <SubmitButton variant="secondary">Încarcă</SubmitButton>
    </ActionForm>
  );
}

/** The logged-in coach's own documents: licence (number, visa, files) and carnet (files). */
export function CoachDocumentsEditor({ userId, docs }: { userId: string; docs: CoachDocs }) {
  const st = coachLicenceStatus(docs.licence);
  return (
    <div className="space-y-3">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">{COACH_DOC_LABEL.licence}</span>
          <Badge tone={st.tone}>{st.label}</Badge>
        </div>
        <ActionForm action={saveCoachLicence} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Număr licență">
              <input name="number" maxLength={30} defaultValue={docs.licence.number ?? ""} autoComplete="off" className={inputClass} />
            </Field>
            <Field label="Valabilă până la" hint="Viza pe sezon">
              <input name="valid_until" type="date" defaultValue={docs.licence.valid_until ?? ""} className={inputClass} />
            </Field>
          </div>
          <SubmitButton variant="secondary">Salvează datele licenței</SubmitButton>
        </ActionForm>
        <FileLinks userId={userId} files={docs.licence.files} canDelete />
        <AddFile kind="licence" count={docs.licence.files.length} />
      </Card>
      <Card className="space-y-3">
        <span className="font-semibold">{COACH_DOC_LABEL.card}</span>
        <FileLinks userId={userId} files={docs.card.files} canDelete />
        <AddFile kind="card" count={docs.card.files.length} />
      </Card>
    </div>
  );
}

/** Read-only: a coach's documents for admins, club managers and the game's officials. */
export function CoachDocumentsView({ userId, docs, name }: { userId: string; docs: CoachDocs; name?: string }) {
  const st = coachLicenceStatus(docs.licence);
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {name && <span className="font-medium">{name}</span>}
        <Badge tone={st.tone}>{st.label}</Badge>
        {docs.licence.number && <span className="text-slate-500">nr. {docs.licence.number}</span>}
      </div>
      {(docs.licence.files.length > 0 || docs.card.files.length > 0) && (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {docs.licence.files.map((f, i) => (
            <a key={f.id} href={docFileUrl(userId, f.id)} target="_blank" className="text-orange-700 underline">
              Licență {i + 1}
            </a>
          ))}
          {docs.card.files.map((f, i) => (
            <a key={f.id} href={docFileUrl(userId, f.id)} target="_blank" className="text-orange-700 underline">
              Carnet {i + 1}
            </a>
          ))}
        </div>
      )}
      {!docs.card.files.length && <p className="text-xs text-slate-500">Carnet de antrenor neîncărcat.</p>}
    </div>
  );
}
