"use client";

import { useEffect, useState } from "react";

export type EidCardView = {
  playerId: string;
  nr: string;
  name: string;
  captain: boolean;
  /** the name on the card does not match the player in the app */
  nameMismatch: boolean;
  url: string | null;
  hasDocument: boolean;
  checkedAt: string | null;
  error: string | null;
  card: {
    frbId: string | null;
    name: string | null;
    born: string | null;
    club: string | null;
    status: string | null;
    season: string | null;
    medicalStart: string | null;
    medicalEnd: string | null;
    rightToPlay: string | null;
    initialRegistration: string | null;
    latestClub: string | null;
    photo: string | null;
  } | null;
};

const roDate = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join(".") : (d ?? "—"));
const isActive = (c: EidCardView) => (c.card?.status ?? "").toLowerCase() === "active";

/**
 * The list's players in jersey order, each opening the ORIGINAL FRB eID card (their site cannot be
 * shown inside the app). Opened cards are ticked; "next" opens the next one not yet seen.
 * The small checks next to each name are the app's own reading of the card, a hint for the coach.
 */
export function EidCards({ cards, gameDay, listKey }: { cards: EidCardView[]; gameDay: string; listKey: string }) {
  const storageKey = `eid-seen:${listKey}`;
  const [seen, setSeen] = useState<Set<string>>(new Set());
  // cards already opened in this browser session (read after the first render, to match the server)
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]") as string[];
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from sessionStorage
      if (saved.length) setSeen(new Set(saved));
    } catch {
      // ignore a broken value
    }
  }, [storageKey]);
  const mark = (id: string) =>
    setSeen((prev) => {
      const next = new Set(prev).add(id);
      sessionStorage.setItem(storageKey, JSON.stringify([...next]));
      return next;
    });
  const reset = () => {
    sessionStorage.removeItem(storageKey);
    setSeen(new Set());
  };
  const withCard = cards.filter((c) => c.url);
  const nextCard = withCard.find((c) => !seen.has(c.playerId));
  const seenCount = withCard.filter((c) => seen.has(c.playerId)).length;

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 mb-3 bg-slate-50/95 px-4 py-2 backdrop-blur">
        {nextCard ? (
          <a
            href={nextCard.url!}
            target="_blank"
            rel="noreferrer"
            onClick={() => mark(nextCard.playerId)}
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-court-orange-strong hover:bg-court-orange-strong-hover px-4 text-base font-bold text-white"
          >
            Deschide cardul #{nextCard.nr} ↗
          </a>
        ) : (
          <div className="flex min-h-12 items-center justify-center rounded-xl bg-emerald-600 px-4 text-base font-bold text-white">
            ✓ Toate cardurile au fost deschise
          </div>
        )}
        <div className="mt-1 flex justify-between text-xs text-slate-500">
          <span>
            Deschise: {seenCount} / {withCard.length}
            {withCard.length < cards.length && ` · ${cards.length - withCard.length} fără card`}
          </span>
          {seenCount > 0 && (
            <button type="button" onClick={reset} className="font-semibold text-brand-700">
              Reia de la început
            </button>
          )}
        </div>
      </div>

      <ul className="space-y-2">
        {cards.map((c) => (
          <Row key={c.playerId} c={c} seen={seen.has(c.playerId)} onOpen={() => mark(c.playerId)} gameDay={gameDay} />
        ))}
      </ul>
      <p className="mt-4 text-xs text-slate-500">
        Cardul se deschide pe site-ul oficial FRB eID. Închideți-l pentru a reveni la listă. Verificările de lângă nume
        sunt citite automat de aplicație de pe card și sunt doar orientative.
      </p>
    </>
  );
}

function Row({ c, seen, onOpen, gameDay }: { c: EidCardView; seen: boolean; onOpen: () => void; gameDay: string }) {
  const k = c.card;
  const medicalOk = !!k?.medicalEnd && k.medicalEnd >= gameDay;
  const body = (
    <>
      <span className="w-8 shrink-0 text-right font-mono text-lg font-bold">{c.nr}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {c.name}
          {c.captain && <span className="ml-1 text-brand-700">(C)</span>}
        </span>
        <span className="mt-0.5 flex flex-wrap gap-1 text-[11px]">
          {!c.url ? (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">fără card FRB eID</span>
          ) : !k ? (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">card necitit</span>
          ) : (
            <>
              <span className={`rounded px-1.5 py-0.5 ${isActive(c) ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                {k.status ?? "status ?"}
              </span>
              <span className={`rounded px-1.5 py-0.5 ${medicalOk ? "bg-slate-100 text-slate-600" : "bg-red-100 text-red-800"}`}>
                viză medicală {medicalOk ? "până la" : "expirată"} {roDate(k.medicalEnd)}
              </span>
              {c.nameMismatch && <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800">alt nume pe card: {k.name}</span>}
            </>
          )}
        </span>
      </span>
      {c.url && (
        <span className={`shrink-0 text-sm font-semibold ${seen ? "text-emerald-700" : "text-brand-700"}`}>
          {seen ? "✓ văzut" : "Deschide ↗"}
        </span>
      )}
    </>
  );
  const cls = `flex min-h-14 items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ${seen ? "ring-emerald-300" : "ring-slate-200"}`;
  return (
    <li>
      {c.url ? (
        <a href={c.url} target="_blank" rel="noreferrer" onClick={onOpen} className={cls}>
          {body}
        </a>
      ) : (
        <div className={cls}>
          {body}
          {c.hasDocument && (
            <a href={`/jucatori/${c.playerId}/legitimatie`} target="_blank" className="shrink-0 text-xs font-semibold text-brand-700 underline">
              poză
            </a>
          )}
        </div>
      )}
    </li>
  );
}
