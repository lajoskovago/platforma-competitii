"use client";

import { useMemo, useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { GAME_BLOCK_MINUTES, REFEREE_POSITIONS, type OfficialPosition } from "@/lib/format";
import type { PlanBlock, PlanGame, PlanPerson } from "@/lib/nomination-plan";
import { saveBulkNominations } from "../meci/actions";

const SHORT: Record<OfficialPosition, string> = {
  referee_1: "Arbitru 1",
  referee_2: "Arbitru 2",
  referee_3: "Arbitru 3",
  scorer: "Scorer",
  assistant_scorer: "Asist. scorer",
  timekeeper: "Cronometror",
  shot_clock: "24\"",
  statistician_1: "Statistician 1",
  statistician_2: "Statistician 2",
  statistician_3: "Statistician 3",
};
const STATUS_ICON = { accepted: "✅", pending: "⏳", rejected: "❌" } as const;
const STATUS_TEXT = { accepted: "a confirmat", pending: "nu a răspuns", rejected: "a refuzat" } as const;

const isRef = (p: OfficialPosition) => (REFEREE_POSITIONS as readonly string[]).includes(p);
const allowed = (g: PlanGame, p: OfficialPosition) => (isRef(p) ? g.referees : g.table);
const cellKey = (g: string, p: string) => `${g}|${p}`;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const dayLabel = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("ro-RO", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Spreadsheet-like nominations: games of a period by venue, one column per position. */
export function PlanGrid({
  blocks,
  positions,
  people,
  warnings,
}: {
  blocks: PlanBlock[];
  positions: OfficialPosition[];
  people: PlanPerson[];
  warnings: Record<string, Record<string, string>>;
}) {
  const games = useMemo(() => blocks.flatMap((b) => b.games), [blocks]);
  const initial = useMemo(() => {
    const m: Record<string, string> = {};
    for (const g of games) for (const p of positions) m[cellKey(g.id, p)] = g.current[p]?.userId ?? "";
    return m;
  }, [games, positions]);
  const [values, setValues] = useState(initial);

  const changes = Object.entries(values)
    .filter(([k, v]) => v !== initial[k])
    .map(([k, u]) => {
      const [g, p] = k.split("|");
      return { g, p, u };
    });

  const nameOf = useMemo(() => new Map(people.map((p) => [p.id, p.name])), [people]);

  // clashes inside the grid (not saved yet): same person twice on a game, or two games too close
  const clash = (g: PlanGame, p: OfficialPosition): string => {
    const u = values[cellKey(g.id, p)];
    if (!u) return "";
    if (positions.some((q) => q !== p && values[cellKey(g.id, q)] === u)) return "de două ori la același meci";
    for (const o of games) {
      if (o.id === g.id || o.date !== g.date) continue;
      if (!positions.some((q) => values[cellKey(o.id, q)] === u)) continue;
      if (Math.abs(minutes(o.time) - minutes(g.time)) < GAME_BLOCK_MINUTES) return `și la meciul de la ${o.time}`;
    }
    return "";
  };

  const optionsFor = (g: PlanGame, p: OfficialPosition) => {
    const list = people.filter((x) => (isRef(p) ? x.referee : x.table) && (!g.region || !x.region || x.region === g.region));
    const cur = g.current[p];
    if (cur && !list.some((x) => x.id === cur.userId))
      list.push({ id: cur.userId, name: cur.name, city: "", region: null, referee: true, table: true });
    return list;
  };

  const setAll = (b: PlanBlock, p: OfficialPosition, u: string) =>
    setValues((v) => {
      const next = { ...v };
      for (const g of b.games) if (allowed(g, p)) next[cellKey(g.id, p)] = u;
      return next;
    });

  if (!games.length) return null;

  return (
    <ActionForm action={saveBulkNominations} className="space-y-5">
      <input type="hidden" name="changes" value={JSON.stringify(changes)} />
      {blocks.map((b) => {
        const blockPeople = (p: OfficialPosition) => optionsFor(b.games[0], p);
        return (
          <section key={b.key} className="rounded-xl border border-subtle bg-surface shadow-sm">
            <header className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-subtle px-3 py-2">
              <h2 className="font-semibold text-brand-900">{b.title}</h2>
              <span className="text-sm text-slate-500">📍 {b.sub}</span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-max text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-2 py-1.5 text-left font-semibold">Ziua / ora</th>
                    <th className="px-2 py-1.5 text-left font-semibold">Meci</th>
                    {positions.map((p) => (
                      <th key={p} className="px-1.5 py-1.5 text-left font-semibold">
                        {SHORT[p]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.games.length > 1 && (
                    <tr className="border-t border-subtle bg-orange-50/60">
                      <td colSpan={2} className="px-2 py-1.5 text-xs font-semibold text-brand-900">
                        Aceeași persoană la toate cele {b.games.length} meciuri →
                      </td>
                      {positions.map((p) => (
                        <td key={p} className="px-1.5 py-1.5">
                          {b.games.some((g) => allowed(g, p)) && (
                            <select
                              aria-label={`${SHORT[p]} la toate meciurile din ${b.title}`}
                              value=""
                              onChange={(e) => setAll(b, p, e.target.value === "-" ? "" : e.target.value)}
                              className="w-40 rounded-md border border-dashed border-court-orange/60 bg-white px-1.5 py-1 text-xs"
                            >
                              <option value="">toate…</option>
                              <option value="-">— golește —</option>
                              {blockPeople(p).map((x) => (
                                <option key={x.id} value={x.id}>
                                  {x.name}
                                  {x.city ? ` · ${x.city}` : ""}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                      ))}
                    </tr>
                  )}
                  {b.games.map((g) => (
                    <tr key={g.id} className="border-t border-subtle align-top">
                      <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">
                        <div className="text-xs text-slate-500 capitalize">{dayLabel(g.date)}</div>
                        <div className="font-semibold text-brand-900">{g.time}</div>
                      </td>
                      <td className="px-2 py-1.5">
                        <a href={`/meci/${g.id}`} className="block max-w-56 font-medium text-brand-900 hover:underline">
                          {g.home} – {g.away}
                        </a>
                        {g.label && <div className="text-xs text-slate-500">{g.label}</div>}
                      </td>
                      {positions.map((p) => {
                        const k = cellKey(g.id, p);
                        if (!allowed(g, p)) return <td key={p} className="px-1.5 py-1.5 text-xs text-slate-400">—</td>;
                        const cur = g.current[p];
                        const val = values[k];
                        const changed = val !== initial[k];
                        const w = val ? warnings[g.id]?.[val] : "";
                        const c = clash(g, p);
                        return (
                          <td key={p} className="px-1.5 py-1.5">
                            <select
                              aria-label={`${SHORT[p]}, ${g.home} – ${g.away}, ${g.time}`}
                              value={val}
                              onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
                              className={`w-40 rounded-md border px-1.5 py-1 text-xs ${
                                changed
                                  ? "border-court-orange bg-orange-50 ring-1 ring-court-orange"
                                  : cur?.status === "rejected"
                                    ? "border-red-300 bg-red-50"
                                    : "border-slate-300 bg-white"
                              }`}
                            >
                              <option value="">—</option>
                              {optionsFor(g, p).map((x) => (
                                <option key={x.id} value={x.id}>
                                  {warnings[g.id]?.[x.id] ? "⚠️ " : ""}
                                  {x.name}
                                  {x.city ? ` · ${x.city}` : ""}
                                </option>
                              ))}
                            </select>
                            {!changed && cur && (
                              <div className="mt-0.5 text-[11px] text-slate-500" title={STATUS_TEXT[cur.status]}>
                                {STATUS_ICON[cur.status]} {STATUS_TEXT[cur.status]}
                              </div>
                            )}
                            {(w || c) && <div className="mt-0.5 max-w-40 text-[11px] text-amber-700">⚠️ {c || w}</div>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      <div className={`sticky bottom-20 z-10 ${changes.length ? "flex" : "hidden lg:flex"} flex-wrap items-center gap-3 rounded-xl border border-subtle bg-white/95 px-3 py-2 shadow-md backdrop-blur lg:bottom-2`}>
        <div className="min-w-0 flex-1 text-sm text-slate-600">
          {changes.length ? (
            <>
              <strong>{changes.length}</strong> modificări nesalvate
              {changes.length <= 4 && (
                <span className="text-slate-500">
                  {" "}
                  ({changes.map((c) => `${SHORT[c.p as OfficialPosition]}: ${c.u ? nameOf.get(c.u) : "—"}`).join(", ")})
                </span>
              )}
            </>
          ) : (
            "Nicio modificare. Alegeți persoanele în tabel, apoi salvați."
          )}
        </div>
        {changes.length > 0 && (
          <button type="button" onClick={() => setValues(initial)} className="text-sm text-slate-500 underline">
            Anulează
          </button>
        )}
        <div className="w-full sm:w-56">
          <SubmitButton disabled={!changes.length}>Salvează și anunță ({changes.length})</SubmitButton>
        </div>
      </div>
    </ActionForm>
  );
}
