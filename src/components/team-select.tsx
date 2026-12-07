import { inputClass } from "@/components/ui";

export type SelectableTeam = {
  id: string;
  name: string;
  category: { name: string; sort_order: number; scope: string } | null;
};

/** Team picker grouped by category ("Regional U12 Masculin", "Național …"). */
export function TeamSelect({
  name,
  teams,
  placeholder,
  required,
}: {
  name: string;
  teams: SelectableTeam[];
  placeholder: string;
  required?: boolean;
}) {
  const byCategory = [...teams]
    .sort((a, b) => (a.category?.sort_order ?? 0) - (b.category?.sort_order ?? 0))
    .reduce<Record<string, SelectableTeam[]>>((acc, t) => {
      (acc[`${t.category?.scope === "national" ? "Național" : "Regional"} ${t.category?.name ?? ""}`] ??= []).push(t);
      return acc;
    }, {});
  return (
    <select name={name} required={required} defaultValue="" className={inputClass}>
      <option value="" disabled={required}>
        {placeholder}
      </option>
      {Object.entries(byCategory).map(([cat, list]) => (
        <optgroup key={cat} label={cat}>
          {list.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
