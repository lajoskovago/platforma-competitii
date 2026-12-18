"use client";

import { useState } from "react";

export type WeekPoint = { week: string; value: number };

const label = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${Number(d)}.${m}`;
};

/** One series, one hue; the current week (last bar) is emphasised. Hover/tap a bar for its value; a table sits under it. */
export function WeeklyBars({ title, points, unit }: { title: string; points: WeekPoint[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.value));
  const total = points.reduce((s, p) => s + p.value, 0);
  const shown = hover ?? points.length - 1;

  return (
    <div className="rounded-xl border border-subtle bg-surface p-4 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-brand-900">{title}</h3>
        <span className="text-xs text-slate-500 tabular-nums">{total} în 12 săptămâni</span>
      </div>
      <div className="mt-1 h-5 text-xs text-slate-600 tabular-nums" aria-live="polite">
        {points[shown] && (
          <>
            Săpt. {label(points[shown].week)}: <b className="text-brand-900">{points[shown].value}</b> {unit}
            {hover === null && " (săptămâna aceasta)"}
          </>
        )}
      </div>
      <div className="mt-2 flex h-32 items-end gap-[2px] border-b border-slate-300" onMouseLeave={() => setHover(null)}>
        {points.map((p, i) => {
          const current = i === points.length - 1;
          return (
            <button
              key={p.week}
              type="button"
              aria-label={`Săptămâna ${label(p.week)}: ${p.value} ${unit}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onClick={() => setHover(i)}
              className="group flex h-full flex-1 items-end"
            >
              <span
                className={`block w-full rounded-t ${current ? "bg-court-orange" : "bg-brand-900/70"} ${hover === i ? "opacity-100 ring-2 ring-brand-900/20" : ""}`}
                style={{ height: p.value ? `${Math.max(3, (p.value / max) * 100)}%` : "0" }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-slate-500 tabular-nums">
        <span>{points[0] && label(points[0].week)}</span>
        <span>săpt. aceasta</span>
      </div>
      <details className="mt-2 text-xs text-slate-600">
        <summary className="cursor-pointer text-slate-500">Tabel</summary>
        <table className="mt-1 w-full tabular-nums">
          <tbody>
            {points.map((p) => (
              <tr key={p.week} className="border-t border-subtle">
                <td className="py-0.5">Săpt. {label(p.week)}</td>
                <td className="py-0.5 text-right">{p.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
