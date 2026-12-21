"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Field, inputClass } from "@/components/ui";
import type { ActionState } from "@/lib/action-state";
import type { Tone } from "@/lib/format";

export type RosterPlayer = {
  id: string;
  name: string;
  licence: string;
  birthYear: string;
  defaultNumber: string;
  medical: { tone: Tone; label: string; ok: boolean };
  /** FRB licence check, for national games and teams */
  frb?: { tone: Tone; label: string; ok: boolean };
  inTeam: boolean;
};

const MAX = 12;

/**
 * Pick up to 12 players with numbers, captain and (for platform games) the starting five,
 * plus the coaches. Used for platform games and for a team's own lists (games not on the platform).
 */
export function RosterEditor({
  action,
  hidden,
  withStarters = true,
  submitLabel = "Salvează lista",
  players,
  picked: initialPicked,
  numbers: initialNumbers,
  captain: initialCaptain,
  starters: initialStarters,
  headCoach,
  assistantCoach,
  previous = null,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  hidden: Record<string, string>;
  withStarters?: boolean;
  submitLabel?: string;
  players: RosterPlayer[];
  picked: string[];
  numbers: Record<string, string>;
  captain: string;
  starters: string[];
  headCoach: string;
  assistantCoach: string;
  /** the team's last list (players, numbers, captain, starters), offered while this one is empty */
  previous?: {
    label: string;
    picked: string[];
    numbers: Record<string, string>;
    captain: string;
    starters: string[];
  } | null;
}) {
  const [picked, setPicked] = useState(() => new Set(initialPicked));
  const [numbers, setNumbers] = useState<Record<string, string>>(() => {
    const n: Record<string, string> = {};
    for (const p of players) n[p.id] = initialNumbers[p.id] ?? p.defaultNumber;
    return n;
  });
  const [captain, setCaptain] = useState(initialCaptain);
  const [starters, setStarters] = useState(() => new Set(initialStarters));
  const toggleStarter = (id: string) => {
    const next = new Set(starters);
    if (next.has(id)) next.delete(id);
    else if (next.size < 5) next.add(id);
    setStarters(next);
  };

  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) {
      next.delete(id);
      if (captain === id) setCaptain("");
      if (starters.has(id)) {
        const st = new Set(starters);
        st.delete(id);
        setStarters(st);
      }
    } else if (next.size < MAX) next.add(id);
    setPicked(next);
  };

  // duplicates among the picked players, to flag them before saving
  const count = new Map<string, number>();
  for (const id of picked) {
    const n = numbers[id];
    if (n) count.set(n, (count.get(n) ?? 0) + 1);
  }

  const copyPrevious = () => {
    if (!previous) return;
    setPicked(new Set(previous.picked.slice(0, MAX)));
    setNumbers((n) => ({
      ...n,
      ...Object.fromEntries(
        Object.entries(previous.numbers).filter(([, v]) => v),
      ),
    }));
    setCaptain(previous.captain);
    if (withStarters) setStarters(new Set(previous.starters.slice(0, 5)));
  };

  const team = players.filter((p) => p.inTeam);
  const others = players.filter((p) => !p.inTeam);
  const full = picked.size >= MAX;

  const row = (p: RosterPlayer) => {
    const on = picked.has(p.id);
    const dup = on && (count.get(numbers[p.id]) ?? 0) > 1;
    return (
      <div
        key={p.id}
        className={`flex items-center gap-3 px-3 py-2 ${on ? "bg-brand-50" : ""}`}
      >
        {/* state-driven toggle + hidden input: React resets the form after a server action,
            which would untick real checkboxes while the rows stay selected */}
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          disabled={!on && full}
          onClick={() => toggle(p.id)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-50"
        >
          <span
            className={`flex size-5 shrink-0 items-center justify-center rounded border text-xs font-bold text-white ${
              on ? "border-brand-600 bg-brand-600" : "border-slate-400 bg-white"
            }`}
          >
            {on && "✓"}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium">{p.name}</span>
            <span className="block truncate text-xs text-slate-500">
              {p.birthYear} · {p.licence}
            </span>
            {p.medical.tone !== "green" && (
              <span className="mt-0.5 block">
                <Badge tone={p.medical.tone}>{p.medical.label}</Badge>
              </span>
            )}
            {p.frb && !p.frb.ok && (
              <span className="mt-0.5 block">
                <Badge tone={p.frb.tone}>{p.frb.label}</Badge>
              </span>
            )}
          </span>
        </button>
        {on && <input type="hidden" name="pick" value={p.id} />}
        {on && (
          <>
            <input
              name={`nr__${p.id}`}
              value={numbers[p.id] ?? ""}
              onChange={(e) =>
                setNumbers((n) => ({
                  ...n,
                  [p.id]: e.target.value.replace(/\D/g, "").slice(0, 2),
                }))
              }
              inputMode="numeric"
              aria-label={`Număr ${p.name}`}
              placeholder="Nr."
              className={`min-h-11 w-14 rounded-lg border px-2 text-center font-mono text-base ${dup ? "border-red-500 bg-red-50" : "border-slate-300"}`}
            />
            <button
              type="button"
              aria-pressed={captain === p.id}
              aria-label={`Căpitan: ${p.name}`}
              onClick={() => setCaptain(p.id)}
              className={`flex min-h-11 w-11 items-center justify-center rounded-lg border text-sm font-bold ${
                captain === p.id
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-300 text-slate-500"
              }`}
            >
              C
            </button>
            {withStarters && (
              <button
                type="button"
                aria-pressed={starters.has(p.id)}
                aria-label={`Start: ${p.name}`}
                onClick={() => toggleStarter(p.id)}
                disabled={!starters.has(p.id) && starters.size >= 5}
                className={`flex min-h-11 w-11 items-center justify-center rounded-lg border text-xs font-bold disabled:opacity-30 ${
                  starters.has(p.id)
                    ? "border-sky-600 bg-sky-600 text-white"
                    : "border-slate-300 text-slate-500"
                }`}
              >
                5
              </button>
            )}
            {withStarters && starters.has(p.id) && (
              <input type="hidden" name="starter" value={p.id} />
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <ActionForm action={action}>
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input type="hidden" name="captain" value={captain} />

      {previous && picked.size === 0 && (
        <button
          type="button"
          onClick={copyPrevious}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-court-orange/50 bg-orange-50 px-3 py-2 text-left text-sm"
        >
          <span>
            <span className="block font-semibold text-brand-900">
              ↺ Copiază lista de la meciul trecut
            </span>
            <span className="block text-xs text-slate-600">
              {previous.picked.length} jucători cu numere
              {withStarters && previous.starters.length
                ? ", căpitan și cei 5 de start"
                : " și căpitan"}{" "}
              · {previous.label}
            </span>
          </span>
          <span className="text-court-orange-strong" aria-hidden>
            ›
          </span>
        </button>
      )}

      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between bg-white/95 px-4 py-2 backdrop-blur">
        <span
          className={`text-sm font-semibold ${full ? "text-brand-700" : "text-slate-700"}`}
        >
          {picked.size} / {MAX} jucători aleși
        </span>
        <span
          className={`text-xs ${starters.size === 5 ? "text-emerald-700" : "text-slate-500"}`}
        >
          {withStarters
            ? `5 de start: ${starters.size}/5 · C = căpitan`
            : "C = căpitan"}
        </span>
      </div>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {team.length ? (
          team.map(row)
        ) : (
          <p className="px-3 py-3 text-sm text-slate-500">
            Niciun jucător repartizat la această echipă.
          </p>
        )}
      </div>

      {others.length > 0 && (
        <details open={others.some((p) => picked.has(p.id))}>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-brand-700">
            Alți jucători ai clubului ({others.length})
          </summary>
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {others.map(row)}
          </div>
        </details>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Antrenor principal">
          <input
            name="head_coach"
            defaultValue={headCoach}
            className={inputClass}
          />
        </Field>
        <Field label="Antrenor secund (opțional)">
          <input
            name="assistant_coach"
            defaultValue={assistantCoach}
            className={inputClass}
          />
        </Field>
      </div>

      <div className="sticky bottom-20 z-10 -mx-4 bg-white/95 px-4 py-2 backdrop-blur lg:bottom-0">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </ActionForm>
  );
}
