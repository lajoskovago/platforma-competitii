"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  FOUL_LABEL,
  SIDES,
  derive,
  periodLabel,
  periodShort,
  sortPlayers,
  timeoutWindow,
  type Side,
} from "@/lib/scoresheet";
import { useSheet, type SheetData } from "../../use-sheet";

/** Read-only view for coaches and club managers: refreshes every few seconds. */
export function LiveSheet({ initial, back, canKeep }: { initial: SheetData; back: string; canKeep: boolean }) {
  const s = useSheet(initial);
  const { sheet, players, events } = s;
  const d = useMemo(() => derive(events, players, sheet.period), [events, players, sheet.period]);
  const name = (side: Side) => (side === "home" ? sheet.home_name : sheet.away_name);

  return (
    <div className="min-h-dvh bg-slate-100 pb-10">
      <header className="sticky top-0 z-10 bg-slate-900 px-3 py-2 text-white shadow">
        <div className="flex items-center justify-between gap-2 text-sm">
          <Link href={back} className="min-h-9 py-2 text-slate-300">
            ← Înapoi
          </Link>
          <span className={`text-[11px] ${s.online ? "text-emerald-400" : "text-red-300"}`}>
            {sheet.status === "ended" ? "Meci încheiat" : s.online ? "● live" : "Fără semnal"}
          </span>
          <span className="font-semibold">{periodLabel(sheet.period)}</span>
        </div>
        <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <span className="truncate text-sm font-semibold">{sheet.home_name}</span>
          <span className="font-mono text-4xl font-bold tabular-nums">
            {d.score.home}
            <span className="px-1 text-slate-500">:</span>
            {d.score.away}
          </span>
          <span className="truncate text-right text-sm font-semibold">{sheet.away_name}</span>
        </div>
        <div className="no-scrollbar mt-1 flex justify-center gap-1 overflow-x-auto text-xs">
          {Array.from({ length: sheet.period }, (_, i) => i + 1).map((n) => {
            const p = d.byPeriod.get(n) ?? { home: 0, away: 0 };
            return (
              <span key={n} className={`shrink-0 rounded px-1.5 py-0.5 tabular-nums ${n === sheet.period ? "bg-white/25" : "bg-white/10"}`}>
                {periodShort(n)} {p.home}–{p.away}
              </span>
            );
          })}
        </div>
      </header>

      <div className="mx-auto grid max-w-3xl gap-3 p-3 sm:grid-cols-2">
        {SIDES.map((side) => {
          const tf = d.teamFouls[side];
          const w = timeoutWindow(sheet.period);
          const tos = events
            .filter((e) => e.kind === "timeout" && e.side === side)
            .sort((a, b) => a.period - b.period || (a.minute ?? 0) - (b.minute ?? 0));
          const usedNow = tos.filter((e) => w.periods.includes(e.period)).length;
          const coach = d.coach[side];
          return (
            <section key={side} className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
              <h2 className="bg-slate-50 px-3 py-2 font-bold">{name(side)}</h2>
              <div className="grid grid-cols-2 gap-2 px-3 py-2 text-sm">
                <div className={`rounded-lg px-2 py-1 ${tf >= 4 ? "bg-red-100 text-red-800" : "bg-slate-100"}`}>
                  <span className="block text-[11px] uppercase text-slate-500">Greșeli echipă ({periodShort(sheet.period)})</span>
                  <span className="text-lg font-bold">{tf}</span>
                  {tf >= 4 && <span className="ml-1 text-xs font-semibold">aruncări libere</span>}
                </div>
                <div className="rounded-lg bg-slate-100 px-2 py-1">
                  <span className="block text-[11px] uppercase text-slate-500">Time-out ({w.label})</span>
                  <span className="text-lg font-bold">
                    {Math.max(0, w.limit - usedNow)} <span className="text-xs font-normal">rămase din {w.limit}</span>
                  </span>
                </div>
              </div>
              {tos.length > 0 && (
                <p className="px-3 pb-1 text-xs text-slate-500">
                  Time-out-uri: {tos.map((e) => `${periodShort(e.period)} min. ${e.minute ?? "?"}`).join(" · ")}
                </p>
              )}
              <table className="w-full text-sm">
                <thead className="text-left text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="w-10 px-3 py-1">Nr.</th>
                    <th className="py-1">Jucător</th>
                    <th className="w-10 py-1 text-right">Pct.</th>
                    <th className="w-28 px-3 py-1">Greșeli</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortPlayers(players.filter((p) => p.side === side)).map((p) => {
                    const l = d.line.get(p.id) ?? { points: 0, fouls: [], out: null };
                    return (
                      <tr key={p.id} className={l.out ? "bg-red-50" : p.entered_period ? "" : "text-slate-400"}>
                        <td className="px-3 py-1.5 font-mono font-bold">{p.jersey_number}</td>
                        <td className="py-1.5">
                          {p.name}
                          {p.is_captain && <span className="text-brand-700"> (C)</span>}
                          {p.is_starter && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] text-sky-800">start</span>}
                          {l.out && <span className="block text-[11px] font-semibold text-red-700">{l.out}</span>}
                        </td>
                        <td className="py-1.5 text-right font-semibold tabular-nums">{l.points}</td>
                        <td className="px-3 py-1.5">
                          <span className="flex gap-0.5" title={l.fouls.map((f) => FOUL_LABEL[f]).join(", ")}>
                            {[0, 1, 2, 3, 4].map((i) => (
                              <span
                                key={i}
                                className={`flex h-5 min-w-5 items-center justify-center rounded text-[10px] font-bold ${
                                  l.fouls[i] ? (i >= 4 ? "bg-red-600 text-white" : "bg-amber-300") : "bg-slate-100"
                                }`}
                              >
                                {l.fouls[i] ?? ""}
                              </span>
                            ))}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-600">
                Antrenor: {(side === "home" ? sheet.home_coach : sheet.away_coach) ?? "—"}
                {coach.fouls.length > 0 && ` · greșeli: ${coach.fouls.join(", ")}`}
                {coach.out && <span className="font-semibold text-red-700"> · {coach.out}</span>}
              </p>
            </section>
          );
        })}
      </div>

      <div className="mx-auto flex max-w-3xl flex-wrap gap-2 px-3">
        <a href={`/foaie/${sheet.id}/pdf`} className="flex min-h-11 flex-1 items-center justify-center rounded-lg bg-court-orange-strong hover:bg-court-orange-strong-hover px-4 text-sm font-bold text-white">
          Descarcă foaia de joc (PDF)
        </a>
        <Link href={`/foaie/${sheet.id}/semnaturi`} className="flex min-h-11 flex-1 items-center justify-center rounded-lg bg-white px-4 text-sm font-semibold ring-1 ring-slate-300">
          ✍️ Semnături
        </Link>
        {canKeep && (
          <Link href={`/foaie/${sheet.id}`} className="flex min-h-11 flex-1 items-center justify-center rounded-lg bg-white px-4 text-sm font-semibold ring-1 ring-slate-300">
            Înapoi la foaia de scorer
          </Link>
        )}
      </div>
    </div>
  );
}
