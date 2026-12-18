"use client";

import type { MouseEvent } from "react";
import { formatTime } from "@/lib/format";

export function SyncBadge({ online, pending }: { online: boolean; pending: number }) {
  if (pending > 0) {
    return (
      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-slate-900">
        {online ? `Se trimit ${pending}…` : `Fără semnal · ${pending} netrimise`}
      </span>
    );
  }
  return online ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
      <span aria-hidden className="size-1.5 rounded-full bg-emerald-400" /> sincronizat
    </span>
  ) : (
    <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-semibold">Fără semnal</span>
  );
}

/** Large warning under the scoreboard while there is no signal or changes are waiting to be sent. */
export function OfflineBanner({ online, pending, since }: { online: boolean; pending: number; since: string | null }) {
  if (online && !pending) return null;
  if (online) {
    return (
      <p role="status" className="mx-2 mt-2 rounded-lg bg-sky-100 px-3 py-2 text-sm font-semibold text-sky-900">
        Se trimit {pending === 1 ? "o modificare" : `${pending} modificări`}…
      </p>
    );
  }
  return (
    <div role="alert" className="mx-2 mt-2 rounded-lg border-2 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-900">
      <p className="font-bold">
        ⚠️ Fără internet
        {pending > 0 && (
          <>
            {" "}
            · {pending === 1 ? "o modificare salvată" : `${pending} modificări salvate`} doar pe acest telefon
            {since && <> (de la {formatTime(since)})</>}
          </>
        )}
      </p>
      <p className="mt-1">
        {pending > 0
          ? "Se trimit singure când revine semnalul. Până atunci nu închideți pagina, nu treceți pe alt telefon și nu ștergeți datele browserului. Scorul live de pe site nu se actualizează."
          : "Puteți continua: acțiunile se salvează pe telefon și se trimit singure când revine semnalul."}
      </p>
    </div>
  );
}

/**
 * Without signal, opening another page would leave the app (it cannot load):
 * links are stopped and the scorer stays on the sheet.
 */
export function guardLinksOffline(online: boolean) {
  return (e: MouseEvent) => {
    if (online && navigator.onLine) return;
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    alert("Fără internet: rămâneți pe această pagină. Acțiunile se salvează pe telefon și se trimit când revine semnalul.");
  };
}
