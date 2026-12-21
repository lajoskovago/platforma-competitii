"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { createConsentLink } from "../actions";

/** Creates a 14-day link and opens WhatsApp with it, so the parent signs on their own phone. */
export function ConsentLinkButton({ playerId, playerName }: { playerId: string; playerName: string }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const text = (u: string) =>
    `Bună ziua! Vă rog să citiți și să semnați acordul pentru ${playerName} (datele jucătorului în platforma FiveCourt): ${u}`;

  async function send() {
    setBusy(true);
    setError("");
    const r = await createConsentLink(playerId);
    setBusy(false);
    if (!r.url) return setError(r.error ?? "Nu am putut crea linkul.");
    setUrl(r.url);
    window.open(`https://wa.me/?text=${encodeURIComponent(text(r.url))}`, "_blank", "noopener");
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={send} disabled={busy} className={buttonClass("secondary", true)}>
        {busy ? "Se pregătește…" : "📲 Trimite părintelui pe WhatsApp"}
      </button>
      {url && (
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text(url))}`}
          target="_blank"
          rel="noopener"
          className="block text-center text-sm font-semibold text-emerald-700 underline"
        >
          Deschide WhatsApp
        </a>
      )}
      {url && (
        <p className="text-xs text-slate-600">
          Link valabil 14 zile, o singură semnătură:{" "}
          <button type="button" onClick={() => navigator.clipboard?.writeText(text(url))} className="font-semibold text-brand-700 underline">
            copiază mesajul
          </button>
        </p>
      )}
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
