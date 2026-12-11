import { Field, inputClass } from "@/components/ui";

export type ListDetails = {
  opponent: string;
  competition: string | null;
  game_date: string;
  game_time: string | null;
  place: string | null;
};

/** Details of a game that is not on the platform, typed in by the coach. */
export function ListFields({ l }: { l?: ListDetails }) {
  return (
    <>
      <Field label="Adversar">
        <input name="opponent" required defaultValue={l?.opponent} placeholder="ex. CSM București" autoComplete="off" className={inputClass} />
      </Field>
      <Field label="Competiția (opțional)" hint="Gol = „Campionatul Național” cu sezonul, ca pe formularul L-12">
        <input
          name="competition"
          defaultValue={l?.competition ?? ""}
          placeholder="ex. Campionatul Național U14 – Turneul 2"
          autoComplete="off"
          className={inputClass}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data">
          <input name="game_date" type="date" required defaultValue={l?.game_date} className={inputClass} />
        </Field>
        <Field label="Ora (opțional)">
          <input name="game_time" type="time" defaultValue={l?.game_time?.slice(0, 5) ?? ""} className={inputClass} />
        </Field>
      </div>
      <Field label="Locul (opțional)">
        <input name="place" defaultValue={l?.place ?? ""} placeholder="Sala, orașul" autoComplete="off" className={inputClass} />
      </Field>
    </>
  );
}
