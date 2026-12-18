"use client";

import Link from "next/link";
import { useState } from "react";
import { JERSEY_RE } from "@/lib/players";
import { SIDES, sortPlayers, type Side, type SheetPlayer } from "@/lib/scoresheet";
import { useSheet, type SheetData } from "../../use-sheet";
import { OfflineBanner, SyncBadge, guardLinksOffline } from "../../sync-badge";

export type ClubPlayer = { id: string; name: string; jersey: string; inTeam: boolean };

const input = "min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-base";

export function TeamEditor({ initial, club }: { initial: SheetData; club: Record<Side, ClubPlayer[]> }) {
  const s = useSheet(initial);
  const { sheet, players, events, supabase } = s;
  const [side, setSide] = useState<Side>("home");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});

  const list = sortPlayers(players.filter((p) => p.side === side));
  const withEvents = new Set(events.map((e) => e.sheet_player_id).filter(Boolean));
  const onSheet = new Set(players.map((p) => p.player_id).filter(Boolean));
  const available = club[side].filter((c) => !onSheet.has(c.id)).sort((a, b) => Number(b.inTeam) - Number(a.inTeam));
  const teamName = side === "home" ? sheet.home_name : sheet.away_name;

  const run = async (fn: () => PromiseLike<{ error: { message: string; code?: string } | null }>, ok?: string) => {
    setMsg({});
    const { error } = await fn();
    if (error) {
      setMsg({
        error:
          error.code === "23505"
            ? "Numărul este deja folosit în această echipă."
            : error.code === "23503"
              ? "Jucătorul are acțiuni pe foaie: ștergeți întâi acțiunile lui (din Acțiuni)."
              : error.message,
      });
    } else if (ok) setMsg({ ok });
    await s.reload();
    return !error;
  };

  const setNumber = (p: SheetPlayer, nr: string) => {
    if (nr === p.jersey_number) return;
    if (!JERSEY_RE.test(nr)) return setMsg({ error: "Numărul trebuie să fie între 0 și 99 (sau 00)." });
    void run(() => supabase.from("sheet_players").update({ jersey_number: nr }).eq("id", p.id));
  };

  const setCaptain = async (p: SheetPlayer) => {
    const current = list.find((x) => x.is_captain);
    if (current && current.id !== p.id) {
      await supabase.from("sheet_players").update({ is_captain: false }).eq("id", current.id);
    }
    void run(() => supabase.from("sheet_players").update({ is_captain: !p.is_captain }).eq("id", p.id));
  };

  const coachField = (key: "coach" | "assistant") => `${side}_${key}` as "home_coach" | "home_assistant" | "away_coach" | "away_assistant";
  const starters = list.filter((p) => p.is_starter).length;

  return (
    <div className="min-h-dvh bg-slate-50 pb-10" onClickCapture={guardLinksOffline(s.online)}>
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-slate-900 px-3 py-2 text-white">
        <Link href={`/foaie/${sheet.id}`} className="min-h-10 py-2 font-semibold">
          ← Foaia de joc
        </Link>
        <SyncBadge online={s.online} pending={s.pendingCount} />
        <a href={`/foaie/${sheet.id}/pdf`} className="min-h-10 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold">
          PDF
        </a>
      </header>
      <OfflineBanner online={s.online} pending={s.pendingCount} since={s.pendingSince} />

      <div className="mx-auto max-w-xl p-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200 p-1">
          {SIDES.map((x) => (
            <button
              key={x}
              onClick={() => {
                setSide(x);
                setMsg({});
              }}
              className={`min-h-11 truncate rounded-lg px-2 text-sm font-semibold ${side === x ? "bg-white shadow" : "text-slate-600"}`}
            >
              {x === "home" ? sheet.home_name : sheet.away_name}
            </button>
          ))}
        </div>

        {msg.error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{msg.error}</p>}
        {msg.ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg.ok}</p>}

        {sheet.game_id && (
          <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
            După începerea meciului, lista se corectează doar aici, de arbitri sau oficialii de masă (de ex. dacă antrenorul a
            greșit un jucător, un număr sau cei 5 de start).
          </p>
        )}

        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="font-semibold">{list.length} / 12 jucători</span>
          <span className={starters === 5 ? "text-emerald-700" : "text-amber-700"}>5 de start: {starters}/5</span>
        </div>

        <div className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {list.length === 0 && <p className="p-3 text-sm text-slate-500">Niciun jucător pe foaie. Adăugați mai jos.</p>}
          {list.map((p) => (
            <div key={`${p.id}-${p.jersey_number}`} className="flex items-center gap-2 px-2 py-2">
              <input
                defaultValue={p.jersey_number}
                inputMode="numeric"
                maxLength={2}
                aria-label={`Număr ${p.name}`}
                onBlur={(e) => setNumber(p, e.target.value.trim())}
                className="min-h-11 w-12 rounded-lg border border-slate-300 text-center font-mono text-base font-bold"
              />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
              <button
                onClick={() => {
                  if (!p.is_starter && starters >= 5) {
                    return setMsg({ error: "Sunt deja 5 jucători de start: scoateți întâi pe cel greșit, apoi alegeți-l pe cel corect." });
                  }
                  void run(() => supabase.from("sheet_players").update({ is_starter: !p.is_starter }).eq("id", p.id));
                }}
                className={`min-h-11 rounded-lg px-2 text-xs font-semibold ${p.is_starter ? "bg-sky-600 text-white" : "bg-slate-100 text-slate-600"}`}
                title="În cei 5 de start"
              >
                Start
              </button>
              <button
                onClick={() => void setCaptain(p)}
                className={`min-h-11 w-11 rounded-lg text-sm font-bold ${p.is_captain ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"}`}
                title="Căpitan"
              >
                C
              </button>
              <button
                onClick={() => {
                  if (withEvents.has(p.id)) return setMsg({ error: "Jucătorul are acțiuni pe foaie: ștergeți întâi acțiunile lui (din Acțiuni)." });
                  if (confirm(`Scoateți ${p.name} de pe foaie?`)) void run(() => supabase.from("sheet_players").delete().eq("id", p.id));
                }}
                className="min-h-11 w-9 rounded-lg text-lg text-red-600"
                aria-label={`Scoate ${p.name}`}
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        {list.length < 12 && (
          <>
            {available.length > 0 && <AddFromClub players={available} onAdd={(c, nr) =>
              run(() => supabase.from("sheet_players").insert({ sheet_id: sheet.id, side, jersey_number: nr, name: c.name, player_id: c.id }), `${c.name} a fost adăugat.`)
            } />}
            <AddNew
              teamName={teamName}
              isPractice={sheet.is_practice}
              onAdd={(nr, last, first) =>
                run(() => supabase.rpc("sheet_quick_add", { p_sheet_id: sheet.id, p_side: side, p_first: first, p_last: last, p_jersey: nr }), `${last} ${first} a fost adăugat.`)
              }
            />
          </>
        )}

        <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-slate-500">Antrenori</h2>
        <div className="mt-2 grid gap-2">
          {(["coach", "assistant"] as const).map((k) => (
            <label key={`${side}-${k}`} className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">{k === "coach" ? "Antrenor principal" : "Antrenor secund"}</span>
              <input
                defaultValue={sheet[coachField(k)] ?? ""}
                onBlur={(e) => {
                  const v = e.target.value.trim() || null;
                  if (v !== sheet[coachField(k)]) void s.updateSheet({ [coachField(k)]: v });
                }}
                className={`${input} w-full`}
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

function AddFromClub({ players, onAdd }: { players: ClubPlayer[]; onAdd: (c: ClubPlayer, nr: string) => Promise<boolean> }) {
  const [id, setId] = useState("");
  const [nr, setNr] = useState("");
  const chosen = players.find((p) => p.id === id);
  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-sm font-semibold">Din lista clubului</p>
      <select
        value={id}
        onChange={(e) => {
          setId(e.target.value);
          setNr(players.find((p) => p.id === e.target.value)?.jersey ?? "");
        }}
        className={`${input} mt-2 w-full`}
      >
        <option value="">Alegeți jucătorul…</option>
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.inTeam ? "" : " (altă echipă a clubului)"}
          </option>
        ))}
      </select>
      <div className="mt-2 flex gap-2">
        <input value={nr} onChange={(e) => setNr(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="Nr." className={`${input} w-20 text-center`} />
        <button
          disabled={!chosen || !JERSEY_RE.test(nr)}
          onClick={async () => {
            if (chosen && (await onAdd(chosen, nr))) {
              setId("");
              setNr("");
            }
          }}
          className="min-h-11 flex-1 rounded-lg bg-slate-900 text-sm font-semibold text-white disabled:opacity-40"
        >
          Adaugă pe foaie
        </button>
      </div>
    </div>
  );
}

function AddNew({ teamName, isPractice, onAdd }: { teamName: string; isPractice: boolean; onAdd: (nr: string, last: string, first: string) => Promise<boolean> }) {
  const [nr, setNr] = useState("");
  const [last, setLast] = useState("");
  const [first, setFirst] = useState("");
  return (
    <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-3">
      <p className="text-sm font-semibold">Jucător nou · {teamName}</p>
      <div className="mt-2 grid grid-cols-[5rem_1fr] gap-2">
        <input value={nr} onChange={(e) => setNr(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="Nr." className={`${input} text-center`} />
        <input value={last} onChange={(e) => setLast(e.target.value)} placeholder="Nume" autoComplete="off" className={input} />
        <span />
        <input value={first} onChange={(e) => setFirst(e.target.value)} placeholder="Prenume" autoComplete="off" className={input} />
      </div>
      <button
        disabled={!JERSEY_RE.test(nr) || !last.trim() || !first.trim()}
        onClick={async () => {
          if (await onAdd(nr, last.trim(), first.trim())) {
            setNr("");
            setLast("");
            setFirst("");
          }
        }}
        className="mt-2 min-h-11 w-full rounded-lg bg-court-orange-strong hover:bg-court-orange-strong-hover text-sm font-bold text-white disabled:opacity-40"
      >
        + Adaugă pe foaie
      </button>
      {!isPractice && (
        <p className="mt-1 text-xs text-slate-600">
          Jucătorul este adăugat și în lista clubului, fără data nașterii; clubul o completează ulterior.
        </p>
      )}
    </div>
  );
}
