"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { SignatureField } from "@/components/signature-field";
import { Field, inputClass } from "@/components/ui";
import { RELATIONSHIP_LABEL } from "@/lib/legal";
import type { ActionState } from "@/lib/action-state";
import { savePlayerConsent } from "../../actions";

/** Filled in by the parent on the coach's phone: name, relationship, the two agreements, signature. */
export function ConsentForm({
  playerId,
  adult,
  action = savePlayerConsent,
  hidden = {},
}: {
  playerId: string;
  adult: boolean;
  /** default: signed on the coach's phone; the public link page passes its own action and token */
  action?: (state: ActionState, fd: FormData) => Promise<ActionState>;
  hidden?: Record<string, string>;
}) {
  const [empty, setEmpty] = useState(true);
  const check = "mt-0.5 size-5 shrink-0 accent-brand-700";
  return (
    <ActionForm action={action}>
      <input type="hidden" name="player_id" value={playerId} />
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Field label="Cine semnează">
        <select name="relationship" required defaultValue={adult ? "player" : "parent"} className={inputClass}>
          {Object.entries(RELATIONSHIP_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Nume și prenume">
        <input name="signer_name" required minLength={3} maxLength={120} autoComplete="off" className={inputClass} />
      </Field>
      <Field label="Telefon (opțional)" hint="Pentru club, dacă trebuie contactat părintele.">
        <input name="signer_phone" type="tel" maxLength={30} autoComplete="off" className={inputClass} />
      </Field>
      <label className="flex items-start gap-2.5 text-sm text-slate-700">
        <input type="checkbox" name="agree" required className={check} />
        <span>Am citit textul de mai sus și sunt de acord cu prelucrarea datelor jucătorului.</span>
      </label>
      <label className="flex items-start gap-2.5 text-sm text-slate-700">
        <input type="checkbox" name="health" required className={check} />
        <span>Îmi dau consimțământul explicit pentru înregistrarea datei de valabilitate a vizei medicale.</span>
      </label>
      <SignatureField label="părinte" onChange={setEmpty} />
      <SubmitButton disabled={empty}>Semnează acordul</SubmitButton>
    </ActionForm>
  );
}
