"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { answerStyle } from "../../answer-style";
import { NEXT_LABEL, nextAction, useHost, useSecondsLeft, type HostState } from "../../use-host";

const STATUS: Record<HostState["status"], string> = {
  lobby: "Se adună jucătorii",
  question: "Întrebare în desfășurare",
  reveal: "Se arată răspunsul",
  leaderboard: "Clasament pe ecran",
  ended: "Joc încheiat",
};

/**
 * Phone remote for the person who runs the game: reads the question aloud, presses one big button.
 * The answer is shown here only, never on the screen before the reveal.
 */
export function Remote({ sessionId }: { sessionId: string }) {
  const { state, error, deadline, act } = useHost(sessionId, 1200);
  const left = useSecondsLeft(deadline);
  const [busy, setBusy] = useState(false);
  if (!state) return <p className="p-6 text-center text-slate-500">{error || "Se încarcă…"}</p>;
  const a = nextAction(state);
  const last = state.status === "leaderboard" && state.index + 1 >= state.total;
  const go = async () => {
    if (!a || busy) return;
    setBusy(true);
    await act(a, { v: state.version });
    setBusy(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-page px-4 pt-4 pb-32">
      <header className="flex items-center gap-3">
        {state.clubLogo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={state.clubLogo} alt="" className="h-11 w-11 rounded-xl bg-white object-contain p-1 ring-1 ring-slate-200" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-wider text-court-orange-strong uppercase">Telecomandă arena</p>
          <h1 className="truncate text-lg font-extrabold text-navy">{state.title}</h1>
        </div>
        <span className="rounded-full bg-navy px-3 py-1 text-xs font-bold text-white tabular-nums">
          {state.status === "lobby" || state.status === "ended" ? `${state.total} întreb.` : `${state.index + 1} / ${state.total}`}
        </span>
      </header>
      <p className="-mt-2 text-sm font-semibold text-slate-500">{STATUS[state.status]}</p>
      {error && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>}

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="jucători" value={state.players.length} />
        <Stat label="au răspuns" value={state.status === "question" ? state.answered : "–"} />
        <Stat label="secunde" value={state.status === "question" ? (left ?? "–") : "–"} hot={state.status === "question" && left != null && left <= 5} />
      </div>

      {state.status === "lobby" && <ScreenLink sessionId={sessionId} open />}

      {state.question && state.status !== "lobby" && state.status !== "ended" && <ReadAloud q={state.question} />}

      {state.status === "lobby" && (
        <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
          Când sunt destui jucători, apăsați <b>Începe jocul</b>. Răspunsul apare singur pe ecran când expiră timpul sau au
          răspuns toți; apoi treceți voi la clasament și la următoarea întrebare.
        </p>
      )}

      {state.status === "ended" ? (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="mb-2 font-bold text-navy">Premii · verificați codul de pe telefonul câștigătorului</h2>
          <ol className="space-y-2">
            {state.top.slice(0, 3).map((r, i) => (
              <li key={r.id} className="flex items-center gap-3">
                <span className="w-6 text-lg">{["🥇", "🥈", "🥉"][i]}</span>
                <span className="flex-1 truncate font-semibold">{r.nickname}</span>
                <span className="text-sm text-slate-500 tabular-nums">{r.points} p</span>
                <span className="rounded-lg bg-orange-50 px-2 py-1 font-mono font-bold tracking-widest text-navy">{r.prize_code ?? "—"}</span>
              </li>
            ))}
          </ol>
          <Link href="/quiz" className="mt-4 block text-center text-sm font-semibold text-navy underline">
            Înapoi la quizuri
          </Link>
        </section>
      ) : (
        <>
          {state.status !== "lobby" && <ScreenLink sessionId={sessionId} />}
          {state.players.length > 0 && (
            <details className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <summary className="cursor-pointer font-semibold text-navy">Jucători ({state.players.length}) · scoate o poreclă nepotrivită</summary>
              <ul className="mt-3 divide-y divide-slate-100">
                {state.players.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 py-2">
                    <span className="flex-1 truncate">{p.nickname}</span>
                    <button
                      onClick={() => confirm(`Scoți „${p.nickname}” din joc?`) && act("kick", { player: p.id })}
                      className="min-h-11 px-2 text-sm font-semibold text-red-700"
                    >
                      Scoate
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <button
            onClick={() => confirm("Închei jocul acum? Se afișează podiumul.") && act("end")}
            className="min-h-11 rounded-2xl border border-red-200 bg-white px-4 py-3 font-semibold text-red-700"
          >
            Încheie jocul
          </button>
        </>
      )}

      {/* the main button stays under the thumb */}
      {a && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <button
            onClick={go}
            disabled={busy}
            className="mx-auto block w-full max-w-md rounded-3xl bg-court-orange-strong px-4 py-5 text-2xl font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-60"
          >
            {last ? "Podiumul" : NEXT_LABEL[state.status]} →
          </button>
        </div>
      )}
    </main>
  );
}

/** The question in big type, to read it aloud; the right answer is marked for the host only. */
function ReadAloud({ q }: { q: NonNullable<HostState["question"]> }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">Citiți cu voce tare</p>
      <p className="mt-1 text-xl leading-snug font-extrabold text-navy">{q.prompt}</p>
      {q.kind === "number" ? (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 font-bold text-emerald-800">
          Răspuns: {q.numberAnswer}
          {q.tolerance ? ` (± ${q.tolerance})` : ""}
        </p>
      ) : q.kind === "order" ? (
        <ol className="mt-3 space-y-1">
          {(q.rightOrder ?? q.options.map((o) => o.i)).map((i, pos) => (
            <li key={i} className="rounded-xl bg-emerald-50 px-3 py-2 font-semibold text-emerald-900">
              {pos + 1}. {q.options.find((o) => o.i === i)?.text}
            </li>
          ))}
        </ol>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {q.options.map((o) => {
            const st = answerStyle(o.i);
            const right = q.kind !== "poll" && q.correct?.includes(o.i);
            return (
              <li key={o.i} className={`flex items-center gap-2 rounded-xl px-3 py-2 font-semibold ${right ? "bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500" : "bg-slate-50 text-navy"}`}>
                <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm ${st.bg} ${st.text}`}>
                  {st.shape}
                </span>
                <span className="flex-1">{o.text}</span>
                {right && <span className="text-sm font-bold">✓ corect</span>}
              </li>
            );
          })}
          {q.kind === "poll" && <li className="text-sm text-slate-500">Sondaj: nu există răspuns corect.</li>}
        </ul>
      )}
    </section>
  );
}

/** The link of the public screen, to send to whoever has the laptop at the arena screen. */
function ScreenLink({ sessionId, open = false }: { sessionId: string; open?: boolean }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the origin is known only in the browser
    setUrl(`${window.location.origin}/arena/ecran/${sessionId}`);
  }, [sessionId]);
  const copy = async () => {
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const share = async () => {
    if (navigator.share) await navigator.share({ title: "Ecranul arenei", url }).catch(() => {});
    else await copy();
  };
  return (
    <details open={open} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <summary className="cursor-pointer font-semibold text-navy">🖥️ Ecranul din sală</summary>
      <p className="mt-2 text-sm text-slate-600">
        Trimiteți linkul celui care are laptopul legat la ecranul arenei. Se deschide fără cont; un click pe ecran îl pune pe tot
        ecranul.
      </p>
      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs break-all text-slate-700">{url}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button onClick={copy} className="min-h-11 rounded-xl bg-subtle-fill px-2 text-sm font-semibold text-navy">
          {copied ? "Copiat ✓" : "Copiază"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`Ecranul arenei: ${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-2 text-sm font-semibold text-white"
        >
          WhatsApp
        </a>
        <button onClick={share} className="min-h-11 rounded-xl bg-subtle-fill px-2 text-sm font-semibold text-navy">
          Trimite…
        </button>
      </div>
      <Link href={`/arena/ecran/${sessionId}`} target="_blank" className="mt-2 block text-center text-xs font-semibold text-slate-500 underline">
        sau deschide-l pe acest dispozitiv
      </Link>
    </details>
  );
}

function Stat({ label, value, hot = false }: { label: string; value: number | string; hot?: boolean }) {
  return (
    <div className={`rounded-2xl py-3 ring-1 ${hot ? "bg-red-600 text-white ring-red-600" : "bg-white text-navy ring-slate-200"}`}>
      <p className="text-2xl font-extrabold tabular-nums">{value}</p>
      <p className={`text-xs ${hot ? "text-white/80" : "text-slate-500"}`}>{label}</p>
    </div>
  );
}
