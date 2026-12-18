"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  COACH_FOULS,
  PLAYER_FOULS,
  derive,
  describeEvent,
  periodLabel,
  periodMinutes,
  periodShort,
  sortEvents,
  sortPlayers,
  type SheetEvent,
} from "@/lib/scoresheet";
import { useSheet, type SheetData } from "../../use-sheet";
import { OfflineBanner, SyncBadge, guardLinksOffline } from "../../sync-badge";

const select = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-base";

export function ActionList({ initial }: { initial: SheetData }) {
  const s = useSheet(initial);
  const { sheet, players, events } = s;
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<number | 0>(0);

  const d = useMemo(() => derive(events, players, sheet.period), [events, players, sheet.period]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const list = sortEvents(events)
    .filter((e) => !filter || e.period === filter)
    .reverse();
  const periods = [...new Set(events.map((e) => e.period))].sort((a, b) => a - b);

  return (
    <div className="min-h-dvh bg-slate-50 pb-10" onClickCapture={guardLinksOffline(s.online)}>
      <header className="sticky top-0 z-10 bg-slate-900 px-3 py-2 text-white">
        <div className="flex items-center justify-between gap-2">
          <Link href={`/foaie/${sheet.id}`} className="min-h-10 py-2 font-semibold">
            ← Foaia de joc
          </Link>
          <SyncBadge online={s.online} pending={s.pendingCount} />
          <span className="font-mono text-lg font-bold tabular-nums">
            {d.score.home}:{d.score.away}
          </span>
        </div>
        <div className="no-scrollbar mt-1 flex gap-1 overflow-x-auto">
          {[0, ...periods].map((p) => (
            <button
              key={p}
              onClick={() => setFilter(p)}
              className={`min-h-9 shrink-0 rounded-full px-3 text-xs font-semibold ${filter === p ? "bg-white text-slate-900" : "bg-white/10"}`}
            >
              {p ? periodShort(p) : `Toate (${events.length})`}
            </button>
          ))}
        </div>
      </header>
      <OfflineBanner online={s.online} pending={s.pendingCount} since={s.pendingSince} />

      {s.error && (
        <button onClick={s.clearError} className="m-3 block rounded-lg bg-red-100 px-3 py-2 text-left text-sm text-red-800">
          {s.error} ✕
        </button>
      )}

      <ul className="mx-auto max-w-xl divide-y divide-slate-200 bg-white">
        {list.length === 0 && <li className="p-4 text-sm text-slate-500">Nicio acțiune încă.</li>}
        {list.map((e) => {
          const desc = describeEvent(e, byId, sheet);
          const run = d.running.get(e.id);
          return (
            <li key={e.id}>
              <button onClick={() => setOpen(open === e.id ? null : e.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left">
                <span className="w-8 shrink-0 text-xs font-semibold text-slate-500">{periodShort(e.period)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{desc.title}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {desc.team} · {new Date(e.at).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </span>
                </span>
                {e.kind === "score" && run && (
                  <span className="shrink-0 font-mono text-sm tabular-nums text-slate-700">
                    {run.home}–{run.away}
                  </span>
                )}
              </button>
              {open === e.id && <Editor e={e} s={s} close={() => setOpen(null)} />}
            </li>
          );
        })}
      </ul>
      <p className="mx-auto max-w-xl px-3 pt-3 text-xs text-slate-500">
        Atingeți o acțiune ca să o modificați sau să o ștergeți. Modificările apar imediat pe toate telefoanele.
      </p>
    </div>
  );
}

function Editor({ e, s, close }: { e: SheetEvent; s: ReturnType<typeof useSheet>; close: () => void }) {
  const { sheet, players } = s;
  const [side, setSide] = useState(e.side);
  const [playerId, setPlayerId] = useState(e.sheet_player_id ?? "");
  const [points, setPoints] = useState(e.points ?? 2);
  const [foul, setFoul] = useState(e.foul ?? "P");
  const [ft, setFt] = useState(e.free_throws ?? 0);
  const [period, setPeriod] = useState(e.period);
  const [minute, setMinute] = useState(e.minute ?? 1);
  const [busy, setBusy] = useState(false);

  const withPlayer = e.kind === "score" || e.kind === "foul";
  const options = sortPlayers(players.filter((p) => p.side === side));

  const save = async () => {
    if (withPlayer && !options.some((p) => p.id === playerId)) return alert("Alegeți jucătorul.");
    setBusy(true);
    const patch: Partial<SheetEvent> = { side, period, sheet_player_id: withPlayer ? playerId : null };
    if (e.kind === "score") patch.points = points;
    if (e.kind === "timeout") patch.minute = minute;
    if (e.kind === "foul" || e.kind === "coach_foul") {
      patch.foul = foul;
      patch.free_throws = ft;
    }
    if (await s.updateEvent(e.id, patch)) close();
    setBusy(false);
  };

  const remove = async () => {
    if (!confirm("Ștergeți această acțiune?")) return;
    setBusy(true);
    if (await s.deleteEvent(e.id)) close();
    setBusy(false);
  };

  return (
    <div className="space-y-2 bg-slate-50 px-3 pb-3 pt-1">
      <div className="grid grid-cols-2 gap-2">
        <select
          value={side}
          onChange={(x) => {
            setSide(x.target.value);
            setPlayerId("");
          }}
          className={select}
          aria-label="Echipa"
        >
          <option value="home">{sheet.home_name}</option>
          <option value="away">{sheet.away_name}</option>
        </select>
        <select value={period} onChange={(x) => setPeriod(Number(x.target.value))} className={select} aria-label="Perioada">
          {Array.from({ length: Math.max(4, sheet.period) }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {periodLabel(n)}
            </option>
          ))}
        </select>
      </div>
      {withPlayer && (
        <select value={playerId} onChange={(x) => setPlayerId(x.target.value)} className={select} aria-label="Jucătorul">
          <option value="">Alegeți jucătorul…</option>
          {options.map((p) => (
            <option key={p.id} value={p.id}>
              #{p.jersey_number} {p.name}
            </option>
          ))}
        </select>
      )}
      {e.kind === "timeout" && (
        <select value={minute} onChange={(x) => setMinute(Number(x.target.value))} className={select} aria-label="Minutul">
          {Array.from({ length: periodMinutes(period, sheet.period_minutes) }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>
              Minutul {m}
            </option>
          ))}
        </select>
      )}
      {e.kind === "score" && (
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <button key={n} onClick={() => setPoints(n)} className={`min-h-11 rounded-lg font-bold ${points === n ? "bg-emerald-600 text-white" : "bg-white ring-1 ring-slate-300"}`}>
              +{n}
            </button>
          ))}
        </div>
      )}
      {(e.kind === "foul" || e.kind === "coach_foul") && (
        <div className="grid grid-cols-2 gap-2">
          <select value={foul} onChange={(x) => setFoul(x.target.value)} className={select} aria-label="Tipul greșelii">
            {(e.kind === "foul" ? PLAYER_FOULS : COACH_FOULS).map((f) => (
              <option key={f.code} value={f.code}>
                {f.code} – {f.label}
              </option>
            ))}
          </select>
          <select value={ft} onChange={(x) => setFt(Number(x.target.value))} className={select} aria-label="Aruncări libere">
            {[0, 1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n} aruncări libere
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <button onClick={remove} disabled={busy} className="min-h-11 rounded-lg border border-red-300 bg-white text-sm font-semibold text-red-700">
          Șterge
        </button>
        <button onClick={close} className="min-h-11 rounded-lg bg-white text-sm ring-1 ring-slate-300">
          Renunță
        </button>
        <button onClick={save} disabled={busy} className="min-h-11 rounded-lg bg-court-orange-strong hover:bg-court-orange-strong-hover text-sm font-bold text-white">
          Salvează
        </button>
      </div>
    </div>
  );
}
