"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  COACH_FOULS,
  PLAYER_FOULS,
  SIDES,
  derive,
  describeEvent,
  periodLabel,
  periodMinutes,
  periodShort,
  shortPlayerName,
  sortEvents,
  sortPlayers,
  type Side,
  type SheetPlayer,
} from "@/lib/scoresheet";
import { useSheet, type SheetData } from "../use-sheet";
import { OfflineBanner, SyncBadge, guardLinksOffline } from "../sync-badge";
import { announceSheetResult } from "../actions";

type Modal =
  | { type: "player"; player: SheetPlayer; foul?: string }
  | { type: "coach"; side: Side; foul?: string }
  | { type: "period" }
  | { type: "timeout"; side: Side }
  | null;

export function Scorer({ initial, back }: { initial: SheetData; back: string }) {
  const s = useSheet(initial);
  const { sheet, players, events } = s;
  const [modal, setModal] = useState<Modal>(null);
  const [toastId, setToastId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const d = useMemo(() => derive(events, players, sheet.period), [events, players, sheet.period]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const name = (side: Side) => (side === "home" ? sheet.home_name : sheet.away_name);
  const ordered = useMemo(() => sortEvents(events), [events]);
  const last = ordered[ordered.length - 1];

  // keep the phone screen on while scoring
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    const get = () => nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    void get();
    const onVis = () => document.visibilityState === "visible" && void get();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!toastId) return;
    const t = setTimeout(() => setToastId(null), 6000);
    return () => clearTimeout(t);
  }, [toastId]);

  const record = (ev: Parameters<typeof s.addEvent>[0]) => {
    const row = s.addEvent(ev);
    setToastId(row.id);
    setModal(null);
  };

  const timeout = (side: Side) => {
    const t = d.timeouts[side];
    if (t.used >= t.limit && !confirm(`${name(side)} a folosit deja ${t.used} time-out-uri în ${t.label} (maxim ${t.limit}). Înregistrați oricum?`)) return;
    setModal({ type: "timeout", side });
  };

  /** "player in": marked by the scorer when a substitute enters (starters are in from the start) */
  const setEntered = async (p: SheetPlayer, entered: boolean) => {
    await s.updatePlayer(p.id, { entered_period: entered ? sheet.period : null });
    setModal(null);
  };

  const tie = d.score.home === d.score.away;
  const endLabel = sheet.status === "ended" ? "Salvează rezultatul" : sheet.period < 4 ? `Încheie ${periodShort(sheet.period)}` : tie ? "Prelungire" : "Încheie meciul";

  const onEnd = async () => {
    if (sheet.status !== "ended" && (sheet.period < 4 || tie)) {
      const next = sheet.period + 1;
      if (!confirm(`Încheiați ${periodLabel(sheet.period).toLowerCase()}? Urmează ${periodLabel(next).toLowerCase()}.`)) return;
      await s.updateSheet({ period: next });
      return;
    }
    if (tie) return alert("Scorul este egal: se joacă prelungire.");
    if (!s.online || !navigator.onLine)
      return alert("Fără internet: meciul se poate încheia doar cu semnal. Acțiunile sunt salvate pe telefon; încercați din nou când revine semnalul.");
    if (s.pendingCount) return alert("Mai sunt modificări netrimise. Așteptați câteva secunde să se trimită, apoi încercați din nou.");
    const msg = sheet.is_practice
      ? `Încheiați meciul de test? Scor final ${d.score.home} – ${d.score.away}.`
      : `Încheiați meciul cu scorul ${sheet.home_name} ${d.score.home} – ${d.score.away} ${sheet.away_name}? Rezultatul apare în clasament și pe site. Greșelile se pot corecta și după.`;
    if (!confirm(msg)) return;
    setBusy(true);
    const { error } = await s.supabase.rpc("end_scoresheet", { p_sheet_id: sheet.id });
    setBusy(false);
    if (error) alert(error.message);
    else if (!sheet.is_practice) void announceSheetResult(sheet.id).catch(() => {});
    await s.reload();
  };

  const undoLast = async () => {
    if (!last) return;
    const desc = describeEvent(last, byId, sheet);
    if (!confirm(`Ștergeți ultima acțiune?\n${desc.title} (${desc.team})`)) return;
    await s.deleteEvent(last.id);
    setToastId(null);
  };

  const toastEvent = toastId ? events.find((e) => e.id === toastId) : undefined;
  const toastPlayerOut = toastEvent?.sheet_player_id ? d.line.get(toastEvent.sheet_player_id)?.out : null;

  return (
    <div className="flex min-h-dvh flex-col bg-slate-100 pb-36" onClickCapture={guardLinksOffline(s.online)}>
      {/* scoreboard */}
      <header className="sticky top-0 z-20 bg-slate-900 px-3 pb-2 pt-2 text-white shadow">
        <div className="flex items-center justify-between gap-2 text-sm">
          <Link href={back} className="min-h-9 px-1 py-2 text-slate-300">
            ← Ieșire
          </Link>
          <SyncBadge online={s.online} pending={s.pendingCount} />
          <Link href={`/foaie/${sheet.id}/semnaturi`} className="min-h-9 rounded-lg bg-white/10 px-2.5 py-2 text-xs font-semibold">
            ✍️ Semnături
          </Link>
          <button onClick={() => setModal({ type: "period" })} className="min-h-9 rounded-lg bg-white/10 px-3 font-semibold">
            {periodLabel(sheet.period)} ▾
          </button>
        </div>
        {sheet.is_practice && <p className="text-center text-[11px] font-semibold uppercase tracking-wide text-amber-300">Meci de test</p>}
        <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <span className="truncate text-sm font-semibold">{sheet.home_name}</span>
          <span className="font-mono text-4xl font-bold tabular-nums">
            {d.score.home}
            <span className="px-1 text-slate-500">:</span>
            {d.score.away}
          </span>
          <span className="truncate text-right text-sm font-semibold">{sheet.away_name}</span>
        </div>
        <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
          {SIDES.map((side) => {
            const tf = d.teamFouls[side];
            const to = d.timeouts[side];
            return (
              <div key={side} className={`flex gap-1 ${side === "away" ? "justify-end" : ""}`}>
                <span className={`rounded px-1.5 py-0.5 ${tf >= 4 ? "bg-red-600 font-bold" : "bg-white/10"}`}>
                  Gr. echipă {tf}
                  {tf >= 4 && " · AL"}
                </span>
                <span className={`rounded px-1.5 py-0.5 ${to.used >= to.limit ? "bg-amber-600" : "bg-white/10"}`}>
                  TO {to.used}/{to.limit}
                </span>
              </div>
            );
          })}
        </div>
      </header>

      <OfflineBanner online={s.online} pending={s.pendingCount} since={s.pendingSince} />

      {sheet.status === "ended" && (
        <p className="mx-2 mt-2 rounded-lg bg-emerald-100 px-3 py-2 text-sm text-emerald-800">
          Meci încheiat{sheet.is_practice ? "" : ": rezultatul a fost salvat"}. Corecturile se fac din Acțiuni, apoi apăsați
          „Salvează rezultatul”.{" "}
          <Link href={`/foaie/${sheet.id}/semnaturi`} className="font-semibold underline">
            Semnături ›
          </Link>
        </p>
      )}
      {s.error && (
        <button onClick={s.clearError} className="mx-2 mt-2 rounded-lg bg-red-100 px-3 py-2 text-left text-sm text-red-800">
          {s.error} ✕
        </button>
      )}

      {/* teams */}
      <div className="grid grid-cols-2 gap-2 p-2">
        {SIDES.map((side) => {
          const list = sortPlayers(players.filter((p) => p.side === side));
          const coach = d.coach[side];
          return (
            <section key={side} className="min-w-0 space-y-1.5">
              <div className="grid grid-cols-2 gap-1">
                <button onClick={() => timeout(side)} className="min-h-11 rounded-lg bg-slate-700 text-sm font-semibold text-white active:bg-slate-900">
                  Time-out
                </button>
                <button
                  onClick={() => setModal({ type: "coach", side })}
                  className={`min-h-11 rounded-lg text-sm font-semibold active:bg-slate-300 ${coach.out ? "bg-red-600 text-white" : "bg-white text-slate-800 ring-1 ring-slate-300"}`}
                >
                  Antrenor{coach.fouls.length > 0 && ` · ${coach.fouls.join(" ")}`}
                </button>
              </div>
              {list.length === 0 && (
                <p className="rounded-lg bg-white p-3 text-xs text-slate-500">
                  Niciun jucător. Adăugați din <Link href={`/foaie/${sheet.id}/echipe`} className="underline">Echipe</Link>.
                </p>
              )}
              {list.map((p) => {
                const l = d.line.get(p.id) ?? { points: 0, fouls: [], out: null };
                return (
                  <button
                    key={p.id}
                    onClick={() => setModal({ type: "player", player: p })}
                    className={`flex w-full items-center gap-2 rounded-lg p-1.5 text-left shadow-sm ring-1 active:scale-[0.98] ${
                      l.out ? "bg-red-50 ring-red-300" : "bg-white ring-slate-200"
                    }`}
                  >
                    <span
                      className={`relative flex size-11 shrink-0 items-center justify-center rounded-lg font-mono text-xl font-bold ${
                        l.out ? "bg-red-500 text-white" : p.entered_period ? "bg-slate-900 text-white" : "border-2 border-dashed border-slate-300 bg-white text-slate-400"
                      }`}
                    >
                      {p.jersey_number}
                      {p.is_starter && <span className="absolute -right-1 -top-1 rounded-full bg-sky-600 px-1 text-[9px] text-white">5</span>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold leading-tight">
                        {shortPlayerName(p.name)}
                        {p.is_captain && <span className="text-brand-700"> (C)</span>}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1">
                        <span className="w-7 shrink-0 text-xs font-bold tabular-nums text-slate-700">{l.points}p</span>
                        <span className="flex min-w-0 gap-px">
                          {[0, 1, 2, 3, 4].map((i) => (
                            <span
                              key={i}
                              className={`flex h-4 min-w-3.5 items-center justify-center rounded-sm px-px text-[8px] font-bold ${
                                l.fouls[i] ? (i >= 4 ? "bg-red-600 text-white" : "bg-amber-400 text-slate-900") : "bg-slate-200"
                              }`}
                            >
                              {l.fouls[i] && l.fouls[i] !== "P" ? l.fouls[i] : ""}
                            </span>
                          ))}
                        </span>
                      </span>
                      {l.out && <span className="block truncate text-[10px] font-semibold text-red-700">{l.out}</span>}
                    </span>
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>

      {/* last action */}
      {toastEvent && (
        <div className="fixed inset-x-2 bottom-20 z-30 flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-sm text-white shadow-lg">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{describeEvent(toastEvent, byId, sheet).title}</span>
            <span className="block truncate text-xs text-slate-300">
              {describeEvent(toastEvent, byId, sheet).team}
              {toastPlayerOut && <span className="font-bold text-red-300"> · {toastPlayerOut}!</span>}
            </span>
          </span>
          <button
            onClick={async () => {
              await s.deleteEvent(toastEvent.id);
              setToastId(null);
            }}
            className="min-h-10 rounded-lg bg-white/15 px-3 font-semibold"
          >
            Anulează
          </button>
        </div>
      )}

      {/* bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 gap-1 border-t border-slate-300 bg-white p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <button onClick={undoLast} disabled={!last} className="min-h-12 rounded-lg bg-slate-100 text-xs font-semibold disabled:opacity-40">
          ↶ Ultima
        </button>
        <Link href={`/foaie/${sheet.id}/actiuni`} className="flex min-h-12 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold">
          Acțiuni ({events.length})
        </Link>
        <Link href={`/foaie/${sheet.id}/echipe`} className="flex min-h-12 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold">
          Echipe
        </Link>
        <button
          onClick={onEnd}
          disabled={busy}
          className={`min-h-12 rounded-lg text-xs font-bold text-white disabled:opacity-50 ${
            sheet.period >= 4 && !tie ? "bg-emerald-600" : "bg-brand-600"
          }`}
        >
          {busy ? "…" : endLabel}
        </button>
      </nav>

      {modal && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40" onClick={() => setModal(null)}>
          <div
            className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            {modal.type === "player" && (
              <PlayerActions
                player={modal.player}
                team={name(modal.player.side as Side)}
                out={d.line.get(modal.player.id)?.out ?? null}
                current={players.find((x) => x.id === modal.player.id) ?? modal.player}
                hasActions={events.some((e) => e.sheet_player_id === modal.player.id)}
                setEntered={(v) => setEntered(modal.player, v)}
                foul={modal.foul}
                pickFoul={(foul) => setModal({ ...modal, foul })}
                onScore={(points) =>
                  record({ kind: "score", side: modal.player.side, sheet_player_id: modal.player.id, points, foul: null, free_throws: null })
                }
                onFoul={(foul, free_throws) =>
                  record({ kind: "foul", side: modal.player.side, sheet_player_id: modal.player.id, points: null, foul, free_throws })
                }
                close={() => setModal(null)}
              />
            )}
            {modal.type === "coach" && (
              <div>
                <h3 className="text-lg font-bold">Greșeală antrenor · {name(modal.side)}</h3>
                <p className="text-xs text-slate-500">Se trece la antrenorul principal; nu intră la greșelile echipei.</p>
                {!modal.foul ? (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {COACH_FOULS.map((f) => (
                      <button key={f.code} onClick={() => setModal({ ...modal, foul: f.code })} className="min-h-16 rounded-xl bg-amber-100 p-2 font-bold">
                        <span className="block text-xl">{f.code}</span>
                        <span className="block text-[11px] font-medium">{f.label}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <FreeThrows
                    title={`Greșeală ${modal.foul}`}
                    onPick={(n) =>
                      record({ kind: "coach_foul", side: modal.side, sheet_player_id: null, points: null, foul: modal.foul!, free_throws: n })
                    }
                    back={() => setModal({ ...modal, foul: undefined })}
                  />
                )}
                <CloseButton close={() => setModal(null)} />
              </div>
            )}
            {modal.type === "timeout" && (
              <div>
                <h3 className="text-lg font-bold">Time-out · {name(modal.side)}</h3>
                <p className="text-xs text-slate-500">În ce minut al perioadei ({periodLabel(sheet.period).toLowerCase()})?</p>
                <div className="mt-3 grid grid-cols-5 gap-2">
                  {Array.from({ length: periodMinutes(sheet.period, sheet.period_minutes) }, (_, i) => i + 1).map((m) => (
                    <button
                      key={m}
                      onClick={() =>
                        record({ kind: "timeout", side: modal.side, sheet_player_id: null, points: null, foul: null, free_throws: null, minute: m })
                      }
                      className="min-h-14 rounded-xl bg-slate-900 text-xl font-bold text-white active:bg-slate-700"
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500">Minutul în curs: dacă au trecut 6:20 din sfert, alegeți 7.</p>
                <CloseButton close={() => setModal(null)} />
              </div>
            )}
            {modal.type === "period" && (
              <div>
                <h3 className="text-lg font-bold">Perioada de joc</h3>
                <p className="text-xs text-slate-500">Schimbați doar dacă perioada a fost trecută greșit.</p>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {Array.from({ length: Math.max(4, sheet.period + 1) }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      onClick={async () => {
                        setModal(null);
                        if (n !== sheet.period) await s.updateSheet({ period: n });
                      }}
                      className={`min-h-12 rounded-xl font-bold ${n === sheet.period ? "bg-brand-600 text-white" : "bg-slate-100"}`}
                    >
                      {periodShort(n)}
                    </button>
                  ))}
                </div>
                <PeriodScores byPeriod={d.byPeriod} upTo={sheet.period} />
                <CloseButton close={() => setModal(null)} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PlayerActions({
  player,
  current,
  hasActions,
  setEntered,
  team,
  out,
  foul,
  pickFoul,
  onScore,
  onFoul,
  close,
}: {
  player: SheetPlayer;
  current: SheetPlayer;
  hasActions: boolean;
  setEntered: (v: boolean) => void;
  team: string;
  out: string | null;
  foul?: string;
  pickFoul: (f: string | undefined) => void;
  onScore: (p: number) => void;
  onFoul: (f: string, ft: number) => void;
  close: () => void;
}) {
  return (
    <div>
      <h3 className="text-lg font-bold">
        #{player.jersey_number} {player.name}
      </h3>
      <p className="text-xs text-slate-500">{team}</p>
      {out && <p className="mt-2 rounded-lg bg-red-100 px-3 py-2 text-sm font-semibold text-red-800">Atenție: {out}. Jucătorul nu mai poate juca.</p>}
      {!foul &&
        (current.entered_period ? (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm">
            <span>
              {current.is_starter ? "În cei 5 de start" : `A intrat în joc (${periodShort(current.entered_period)})`}
            </span>
            {!current.is_starter && !hasActions && (
              <button onClick={() => setEntered(false)} className="min-h-9 text-xs font-semibold text-red-700">
                Anulează intrarea
              </button>
            )}
          </div>
        ) : (
          <button onClick={() => setEntered(true)} className="mt-2 min-h-12 w-full rounded-xl bg-sky-600 font-semibold text-white active:bg-sky-800">
            ✕ A intrat în joc
          </button>
        ))}
      {!foul ? (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((p) => (
              <button key={p} onClick={() => onScore(p)} className="min-h-20 rounded-xl bg-emerald-600 text-3xl font-bold text-white active:bg-emerald-800">
                +{p}
                <span className="block text-[11px] font-medium">{p === 1 ? "aruncare liberă" : p === 2 ? "coș 2 puncte" : "coș 3 puncte"}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-700">Greșeală</p>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {PLAYER_FOULS.map((f) => (
              <button key={f.code} onClick={() => pickFoul(f.code)} className={`min-h-16 rounded-xl p-2 font-bold active:opacity-70 ${f.code === "P" ? "bg-amber-300" : f.code === "D" ? "bg-red-200" : "bg-amber-100"}`}>
                <span className="block text-xl">{f.code}</span>
                <span className="block text-[11px] font-medium">{f.label}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <FreeThrows title={`Greșeală ${foul}`} onPick={(n) => onFoul(foul, n)} back={() => pickFoul(undefined)} />
      )}
      <CloseButton close={close} />
    </div>
  );
}

function FreeThrows({ title, onPick, back }: { title: string; onPick: (n: number) => void; back: () => void }) {
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold">{title}: câte aruncări libere se acordă?</p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((n) => (
          <button key={n} onClick={() => onPick(n)} className="min-h-16 rounded-xl bg-slate-900 text-2xl font-bold text-white active:bg-slate-700">
            {n}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">0 = fără aruncări libere (ex. greșeală în atac sau sub limita de echipă).</p>
      <button onClick={back} className="mt-2 min-h-11 text-sm text-slate-600">
        ← Altă greșeală
      </button>
    </div>
  );
}

function CloseButton({ close }: { close: () => void }) {
  return (
    <button onClick={close} className="mt-4 min-h-12 w-full rounded-xl bg-slate-100 font-semibold">
      Închide
    </button>
  );
}

function PeriodScores({ byPeriod, upTo }: { byPeriod: Map<number, { home: number; away: number }>; upTo: number }) {
  return (
    <div className="mt-4 flex flex-wrap gap-2 text-sm">
      {Array.from({ length: upTo }, (_, i) => i + 1).map((n) => {
        const s = byPeriod.get(n) ?? { home: 0, away: 0 };
        return (
          <span key={n} className="rounded-lg bg-slate-100 px-2 py-1 tabular-nums">
            {periodShort(n)}: {s.home}–{s.away}
          </span>
        );
      })}
    </div>
  );
}
