"use client";

import { useState } from "react";
import { readEidQr } from "@/lib/eid-qr";
import { licencePicturesWithoutEid, saveEidLinks } from "./actions";

/** One-time: read the FRB eID QR codes from the licence pictures already uploaded (in this browser). */
export function EidBackfill() {
  const [state, setState] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const todo = await licencePicturesWithoutEid();
      if (!todo.length) {
        setState("Nu există poze de legitimații fără link FRB eID.");
        return;
      }
      const found: { id: string; url: string }[] = [];
      const missed: string[] = [];
      for (let i = 0; i < todo.length; i++) {
        setState(`Se citesc pozele: ${i + 1} / ${todo.length} · coduri găsite: ${found.length}`);
        try {
          const res = await fetch(`/jucatori/${todo[i].id}/legitimatie`);
          const url = res.ok ? await readEidQr(await res.blob()) : null;
          if (url) found.push({ id: todo[i].id, url });
          else missed.push(todo[i].name);
        } catch {
          missed.push(todo[i].name);
        }
      }
      setState(`Se salvează ${found.length} linkuri și se citesc cardurile de la FRB…`);
      const r = found.length ? await saveEidLinks(found) : { saved: 0, read: 0 };
      setState(
        `Gata: ${r.saved} linkuri salvate, ${r.read} carduri citite de la FRB.` +
          (missed.length ? ` Fără cod QR lizibil (${missed.length}): ${missed.join(", ")}.` : ""),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="min-h-11 w-full rounded-lg border border-navy bg-surface text-navy hover:bg-subtle-fill px-4 text-sm font-semibold disabled:opacity-60"
      >
        {busy ? "Se lucrează…" : "Citește codurile QR din legitimațiile încărcate"}
      </button>
      {state && <p className="mt-2 text-xs text-slate-600">{state}</p>}
    </div>
  );
}
