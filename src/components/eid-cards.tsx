"use client";

import { useState } from "react";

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

const time = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
const roDate = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join(".") : d ?? "—");

/** The FRB eID cards of a list, in jersey order: tap a card to see its back, like in the wallet. */
export function EidCards({ cards, gameDay }: { cards: EidCardView[]; gameDay: string }) {
  return (
    <>
      <nav className="sticky top-0 z-10 -mx-4 mb-3 flex gap-1.5 overflow-x-auto bg-slate-50/95 px-4 py-2 backdrop-blur">
        {cards.map((c) => (
          <a
            key={c.playerId}
            href={`#card-${c.playerId}`}
            className={`min-h-9 min-w-9 rounded-lg px-2 py-1.5 text-center font-mono text-sm font-bold ring-1 ${
              !c.card ? "bg-white text-slate-400 ring-slate-200" : active(c) ? "bg-emerald-600 text-white ring-emerald-600" : "bg-red-600 text-white ring-red-600"
            }`}
          >
            {c.nr}
          </a>
        ))}
      </nav>
      <div className="space-y-3">
        {cards.map((c) => (
          <Card key={c.playerId} c={c} gameDay={gameDay} />
        ))}
      </div>
    </>
  );
}

const active = (c: EidCardView) => (c.card?.status ?? "").toLowerCase() === "active";

function Card({ c, gameDay }: { c: EidCardView; gameDay: string }) {
  const [back, setBack] = useState(false);
  const k = c.card;
  const medicalOk = !!k?.medicalEnd && k.medicalEnd >= gameDay;
  return (
    <section id={`card-${c.playerId}`} className="scroll-mt-16">
      <div className="mb-1 flex items-baseline gap-2 px-1">
        <span className="font-mono text-lg font-bold">{c.nr}</span>
        <span className="font-semibold">
          {c.name}
          {c.captain && <span className="ml-1 text-brand-700">(C)</span>}
        </span>
      </div>
      {!k ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
          {c.url ? (
            <>
              Cardul FRB eID nu a putut fi citit acum{c.error ? ` (${c.error})` : ""}.{" "}
              <a href={c.url} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">
                Deschide cardul oficial ↗
              </a>
            </>
          ) : (
            <>Fără card FRB eID în aplicație.</>
          )}
          {c.hasDocument && (
            <>
              {" "}
              <a href={`/jucatori/${c.playerId}/legitimatie`} target="_blank" className="font-semibold text-brand-700 underline">
                Vezi legitimația încărcată
              </a>
            </>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setBack((b) => !b)}
          aria-label={back ? "Arată fața cardului" : "Arată spatele cardului"}
          className="block w-full rounded-2xl bg-gradient-to-br from-[#0A2A66] to-[#1452CC] p-4 text-left text-white shadow-md"
        >
          {!back ? (
            <div className="flex gap-3">
              {k.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- photo from the FRB eID card
                <img src={k.photo} alt={`Fotografia: ${k.name ?? c.name}`} className="h-28 w-22 shrink-0 rounded-lg bg-white/10 object-cover" />
              ) : (
                <div className="flex h-28 w-22 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs text-white/60">fără poză</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold tracking-widest text-white/60">FRB eID</div>
                <div className="truncate text-base font-bold leading-tight">{k.name ?? c.name}</div>
                <div className="mt-1 font-mono text-sm">{k.frbId ?? "—"}</div>
                <div className="mt-1 truncate text-xs text-white/80">{k.club ?? ""}</div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-md px-2 py-0.5 text-sm font-bold ${active(c) ? "bg-emerald-500" : "bg-red-600"}`}>
                    {k.status ?? "status necunoscut"}
                  </span>
                  <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs">Sezon {k.season ?? "—"}</span>
                </div>
              </div>
            </div>
          ) : (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
              <Item label="Viză medicală" value={`${roDate(k.medicalStart)} – ${roDate(k.medicalEnd)}`} bad={!medicalOk} />
              <Item label="Drept de joc" value={k.rightToPlay ?? "—"} />
              <Item label="Născut(ă)" value={k.born ?? "—"} />
              <Item label="Prima legitimare" value={roDate(k.initialRegistration)} />
              <div className="col-span-2">
                <Item label="Ultimul club" value={k.latestClub ?? k.club ?? "—"} />
              </div>
            </dl>
          )}
          <div className="mt-3 flex items-center justify-between text-[11px] text-white/70">
            <span>{back ? "Atingeți pentru față" : "Atingeți pentru spate"}</span>
            <span>date FRB eID · {time(c.checkedAt)}</span>
          </div>
        </button>
      )}
      {k && c.nameMismatch && (
        <p className="mt-1 px-1 text-xs font-semibold text-red-700">
          ⚠️ Numele de pe card ({k.name}) nu se potrivește cu jucătorul din listă.
        </p>
      )}
      {k && c.url && (
        <div className="mt-1 flex justify-between px-1 text-xs">
          {!medicalOk ? <span className="font-semibold text-red-700">Viză medicală expirată la data meciului</span> : <span />}
          <a href={c.url} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">
            Deschide cardul oficial ↗
          </a>
        </div>
      )}
    </section>
  );
}

function Item({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-white/60">{label}</dt>
      <dd className={`font-semibold ${bad ? "text-red-300" : ""}`}>{value}</dd>
    </div>
  );
}
