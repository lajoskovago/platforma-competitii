import { OfficialFields } from "@/components/official-fields";
import { Field, inputClass } from "@/components/ui";

/** Role / region / official fields for user forms (what is offered depends on who edits). */
export function UserRoleFields({
  isMaster,
  defaults,
}: {
  isMaster: boolean;
  defaults?: {
    region?: string | null;
    is_referee?: boolean;
    is_table_official?: boolean;
    city?: string | null;
    table_skills?: string[];
  };
}) {
  return (
    <>
      <Field label="Regiune" hint="Obligatorie pentru arbitri și oficiali">
        <select name="region" defaultValue={defaults?.region ?? ""} className={inputClass}>
          <option value="">—</option>
          <option value="SR5">SR5</option>
          <option value="SR6">SR6</option>
        </select>
      </Field>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Arbitraj</legend>
        <label className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm">
          <input type="checkbox" name="is_referee" defaultChecked={defaults?.is_referee} className="h-5 w-5 accent-brand-600" />
          Arbitru
        </label>
        <label className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm">
          <input
            type="checkbox"
            name="is_table_official"
            defaultChecked={defaults?.is_table_official}
            className="h-5 w-5 accent-brand-600"
          />
          Oficial de masă
        </label>
        {isMaster && (
          <p className="text-xs text-slate-500">
            Administratorii și cei care fac nominalizări se numesc din <strong>Admin → Oameni și roluri</strong>.
          </p>
        )}
      </fieldset>
      <details className="rounded-lg border border-slate-200 px-3" open={!!(defaults?.city || defaults?.table_skills?.length)}>
        <summary className="cursor-pointer py-2 text-sm font-medium text-slate-700">Oraș și calificări (arbitri / oficiali)</summary>
        <div className="space-y-3 pb-3">
          <OfficialFields city={defaults?.city} skills={defaults?.table_skills ?? []} />
        </div>
      </details>
    </>
  );
}
