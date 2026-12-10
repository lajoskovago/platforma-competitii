import { Field, inputClass } from "@/components/ui";

export type PlayerValues = {
  first_name: string;
  last_name: string;
  birth_date: string | null;
  gender: string | null;
  jersey_number: string | null;
  medical_valid_until: string | null;
  notes: string | null;
};

/** Personal data fields, shared by the "add" and "edit" forms. */
export function PlayerFields({ p }: { p?: PlayerValues }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nume">
          <input name="last_name" required defaultValue={p?.last_name} autoComplete="off" className={inputClass} />
        </Field>
        <Field label="Prenume">
          <input name="first_name" required defaultValue={p?.first_name} autoComplete="off" className={inputClass} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data nașterii">
          <input name="birth_date" type="date" required defaultValue={p?.birth_date ?? ""} className={inputClass} />
        </Field>
        <Field label="Sex">
          <select name="gender" required defaultValue={p?.gender ?? ""} className={inputClass}>
            <option value="" disabled>
              Alegeți…
            </option>
            <option value="M">Masculin</option>
            <option value="F">Feminin</option>
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Număr tricou" hint="Numărul obișnuit; se poate schimba la fiecare meci">
          <input
            name="jersey_number"
            inputMode="numeric"
            pattern="00|[0-9]|[1-9][0-9]"
            maxLength={2}
            defaultValue={p?.jersey_number ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Viza medicală valabilă până la" hint="Gol = fără viză">
          <input name="medical_valid_until" type="date" defaultValue={p?.medical_valid_until ?? ""} className={inputClass} />
        </Field>
      </div>
      <Field label="Observații (opțional)">
        <input name="notes" defaultValue={p?.notes ?? ""} className={inputClass} />
      </Field>
    </>
  );
}

export type TeamOption = { id: string; label: string };

/** Team checkboxes; only the teams listed are offered (a coach sees only own teams). */
export function TeamChecks({ teams, checked }: { teams: TeamOption[]; checked?: Set<string> }) {
  if (!teams.length) return null;
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-medium text-slate-700">Echipe</legend>
      <div className="flex flex-wrap gap-2">
        {teams.map((t) => (
          <label
            key={t.id}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm has-checked:border-orange-500 has-checked:bg-orange-50"
          >
            <input type="hidden" name="offered" value={t.id} />
            <input type="checkbox" name="team_id" value={t.id} defaultChecked={checked?.has(t.id)} className="size-4 accent-orange-600" />
            {t.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
