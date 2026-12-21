"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, inputClass } from "@/components/ui";
import { setMedicalForPlayers } from "./actions";

/** Tick players and give them all the same medical clearance date. */
export function BulkMedical({ players }: { players: { id: string; name: string; note: string }[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const all = picked.size === players.length;
  const flip = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <ActionForm action={setMedicalForPlayers} className="space-y-3">
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="player_id" value={id} />
      ))}
      <button
        type="button"
        onClick={() => setPicked(all ? new Set() : new Set(players.map((p) => p.id)))}
        className="text-sm font-semibold text-brand-700 underline"
      >
        {all ? "Debifează tot" : `Bifează toți (${players.length})`}
      </button>
      <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {players.map((p) => (
          <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1.5">
            <input type="checkbox" checked={picked.has(p.id)} onChange={() => flip(p.id)} className="size-5 accent-brand-700" />
            <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
            <span className="shrink-0 text-xs text-slate-500">{p.note}</span>
          </label>
        ))}
      </div>
      <Field label="Viza medicală valabilă până la">
        <input type="date" name="medical_valid_until" required className={inputClass} />
      </Field>
      <SubmitButton disabled={!picked.size}>Salvează pentru {picked.size} {picked.size === 1 ? "jucător" : "jucători"}</SubmitButton>
    </ActionForm>
  );
}
