"use client";

import { useEffect, useRef } from "react";
import { answerStyle } from "../../answer-style";
import { NEXT_LABEL, nextAction, useHost, useSecondsLeft, type HostState } from "../../use-host";

/** Full-screen arena view: lobby with the QR code, questions with a countdown, answers, leaderboard, podium. */
export function Screen({ sessionId, qrSvg }: { sessionId: string; qrSvg: string }) {
  const { state, error, deadline, act } = useHost(sessionId, 1000);
  const left = useSecondsLeft(deadline);
  const revealed = useRef<number>(-1);

  // show the answer by itself when the time is up or everybody answered (once per question)
  useEffect(() => {
    if (!state || state.status !== "question" || revealed.current === state.version) return;
    const everyone = state.players.length > 0 && state.answered >= state.players.length;
    if (left === 0 || everyone) {
      revealed.current = state.version;
      void act("reveal", { v: state.version });
    }
  }, [state, left, act]);

  // Space / → : next step (the remote does the same from a phone)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!state || (e.key !== " " && e.key !== "ArrowRight")) return;
      e.preventDefault();
      const a = nextAction(state);
      if (a) void act(a, { v: state.version });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, act]);

  if (!state) return <div className="flex min-h-dvh items-center justify-center text-2xl text-slate-500">{error || "Se încarcă…"}</div>;
  const a = nextAction(state);

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-8 py-4">
        {state.clubLogo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={state.clubLogo} alt="" className="h-14 w-14 object-contain" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-2xl font-extrabold text-navy">{state.title}</p>
          <p className="text-slate-500">{state.club}</p>
        </div>
        {state.status !== "lobby" && state.status !== "ended" && (
          <p className="text-xl font-bold text-slate-500 tabular-nums">
            {state.index + 1} / {state.total}
          </p>
        )}
        {state.status !== "lobby" && state.status !== "ended" && (
          // late fans can still scan to join during the game
          <div className="ml-4 flex items-center gap-2">
            <span className="text-right text-sm leading-tight text-slate-500">
              Scanează
              <br />
              și joacă
            </span>
            <div className="h-20 w-20 rounded-lg bg-white p-1 ring-1 ring-slate-200 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          </div>
        )}
      </header>

      <main className="flex flex-1 flex-col px-8 py-6">
        {state.status === "lobby" && <Lobby state={state} qrSvg={qrSvg} onKick={(p) => act("kick", { player: p })} />}
        {state.status === "question" && <Question state={state} left={left} />}
        {(state.status === "reveal" || state.status === "leaderboard") && state.question && (state.status === "reveal" ? <Reveal state={state} /> : <Board state={state} />)}
        {state.status === "ended" && <Podium state={state} />}
      </main>

      <footer className="flex items-center gap-3 border-t border-slate-200 bg-white px-8 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/fivecourt-logo-full.png" alt="FiveCourt" className="h-7 w-auto" />
        <span className="text-sm text-slate-500">Cinci pe teren. Tot meciul sincronizat.</span>
        <span className="flex-1" />
        {error && <span className="text-sm text-amber-700">{error}</span>}
        <button
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-navy"
        >
          Ecran complet
        </button>
        {state.status !== "ended" && (
          <button onClick={() => confirm("Închei jocul acum?") && act("end")} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-red-700">
            Încheie
          </button>
        )}
        {a && (
          <button onClick={() => act(a, { v: state.version })} className="rounded-xl bg-court-orange-strong px-5 py-2 font-bold text-white">
            {state.status === "leaderboard" && state.index + 1 >= state.total ? "Podiumul" : NEXT_LABEL[state.status]} →
          </button>
        )}
      </footer>
    </div>
  );
}

function Lobby({ state, qrSvg, onKick }: { state: HostState; qrSvg: string; onKick: (id: string) => void }) {
  return (
    <div className="grid flex-1 items-center gap-10 lg:grid-cols-[auto_1fr]">
      <div className="mx-auto flex flex-col items-center">
        <div className="w-[min(52vh,520px)] rounded-3xl bg-white p-4 shadow-lg [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <p className="mt-4 text-center text-3xl font-extrabold text-navy">Scanează codul cu telefonul și joacă!</p>
        <p className="mt-1 text-center text-lg text-slate-500">Fără cont, doar o poreclă.</p>
      </div>
      <div className="min-w-0">
        <p className="text-4xl font-extrabold text-navy">
          {state.players.length} {state.players.length === 1 ? "jucător" : "jucători"}
        </p>
        <p className="mb-5 text-lg text-slate-500">Jocul începe când apasă organizatorul. Click pe o poreclă o scoate din joc.</p>
        <ul className="flex flex-wrap gap-2">
          {state.players.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => confirm(`Scoți „${p.nickname}” din joc?`) && onKick(p.id)}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-lg font-bold text-navy shadow-sm hover:border-red-300"
              >
                {p.nickname}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Question({ state, left }: { state: HostState; left: number | null }) {
  const q = state.question!;
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-start gap-6">
        <h1 className="flex-1 text-5xl leading-tight font-extrabold text-navy">{q.prompt}</h1>
        <div className={`flex h-28 w-28 shrink-0 items-center justify-center rounded-full text-5xl font-extrabold tabular-nums ${left != null && left <= 5 ? "bg-red-600 text-white" : "bg-navy text-white"}`}>
          {left ?? q.timeLimit}
        </div>
      </div>
      {q.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={q.image} alt="" className="mx-auto my-4 max-h-[32vh] rounded-2xl object-contain" />
      )}
      <Options state={state} reveal={false} />
      <p className="mt-4 text-right text-2xl font-bold text-slate-500 tabular-nums">
        {state.answered} / {state.players.length} au răspuns
      </p>
    </div>
  );
}

function Options({ state, reveal }: { state: HostState; reveal: boolean }) {
  const q = state.question!;
  if (q.kind === "number") {
    return reveal ? null : <p className="mt-10 text-center text-4xl font-bold text-slate-500">Scrieți un număr pe telefon. Cel mai aproape câștigă!</p>;
  }
  if (q.kind === "order") {
    const text = new Map(q.options.map((o) => [o.i, o.text]));
    const list = reveal && q.rightOrder ? q.rightOrder.map((i) => ({ i, text: text.get(i)! })) : q.options;
    return (
      <ol className="mt-6 grid gap-3">
        {list.map((o, pos) => (
          <li key={o.i} className={`flex items-center gap-4 rounded-2xl px-6 py-4 text-3xl font-bold ${reveal ? "bg-emerald-600 text-white" : "bg-white text-navy shadow-sm"}`}>
            {reveal && <span className="tabular-nums">{pos + 1}.</span>}
            {o.text}
          </li>
        ))}
      </ol>
    );
  }
  const counts = state.dist?.counts ?? [];
  const max = Math.max(1, ...counts);
  return (
    <div className={`mt-6 grid flex-1 gap-4 ${q.options.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {q.options.map((o) => {
        const st = answerStyle(o.i);
        const right = q.correct?.includes(o.i);
        const dim = reveal && q.kind !== "poll" && !right;
        return (
          <div key={o.i} className={`relative flex items-center gap-4 overflow-hidden rounded-3xl px-6 py-5 ${st.bg} ${st.text} ${dim ? "opacity-35" : ""}`}>
            <span aria-hidden className="text-4xl">
              {st.shape}
            </span>
            <span className="flex-1 text-3xl leading-tight font-bold">{o.text}</span>
            {reveal && (
              <span className="text-3xl font-extrabold tabular-nums">
                {right && q.kind !== "poll" ? "✓ " : ""}
                {counts[o.i] ?? 0}
              </span>
            )}
            {reveal && <span className="absolute inset-x-0 bottom-0 h-2 bg-white/60" style={{ width: `${((counts[o.i] ?? 0) / max) * 100}%` }} />}
          </div>
        );
      })}
    </div>
  );
}

function Reveal({ state }: { state: HostState }) {
  const q = state.question!;
  const d = state.dist;
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="text-4xl leading-tight font-extrabold text-navy">{q.prompt}</h1>
      {q.kind === "number" ? (
        <div className="mt-10 text-center">
          <p className="text-2xl text-slate-500">Răspunsul corect</p>
          <p className="text-8xl font-extrabold text-navy tabular-nums">{q.numberAnswer}</p>
          {d?.closest && (
            <p className="mt-6 text-3xl text-slate-700">
              Cel mai aproape: <b className="text-navy">{d.closest.nickname}</b> ({d.closest.value})
            </p>
          )}
        </div>
      ) : (
        <Options state={state} reveal />
      )}
      {q.kind !== "poll" && d && (
        <p className="mt-4 text-right text-2xl font-bold text-slate-500 tabular-nums">
          {d.right} din {d.answered} au răspuns corect
        </p>
      )}
    </div>
  );
}

function Board({ state }: { state: HostState }) {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <h1 className="mb-6 text-center text-5xl font-extrabold text-navy">Clasament</h1>
      <ol className="space-y-3">
        {state.top.slice(0, 8).map((r, i) => (
          <li key={r.id} className={`flex items-center gap-5 rounded-2xl px-6 py-4 text-3xl font-bold ${i === 0 ? "bg-court-orange text-white" : "bg-white text-navy shadow-sm"}`}>
            <span className="w-10 tabular-nums">{i + 1}.</span>
            <span className="flex-1 truncate">{r.nickname}</span>
            <span className="tabular-nums">{r.points}</span>
          </li>
        ))}
      </ol>
      {state.top.length === 0 && <p className="text-center text-2xl text-slate-500">Încă nimeni nu are puncte.</p>}
    </div>
  );
}

function Podium({ state }: { state: HostState }) {
  const [first, second, third] = state.top;
  const step = (r: HostState["top"][number] | undefined, place: number, h: string, medal: string) => (
    <div className="flex w-1/3 flex-col items-center justify-end">
      {r && (
        <>
          <p className="text-5xl">{medal}</p>
          <p className="mt-2 max-w-full truncate text-3xl font-extrabold text-navy">{r.nickname}</p>
          <p className="text-2xl text-slate-500 tabular-nums">{r.points} p</p>
        </>
      )}
      <div className={`mt-3 flex w-full items-start justify-center rounded-t-3xl pt-4 text-5xl font-extrabold text-white ${h} ${place === 1 ? "bg-court-orange" : "bg-navy"}`}>{place}</div>
    </div>
  );
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="text-center text-5xl font-extrabold text-navy">Câștigătorii</h1>
      <div className="mx-auto mt-auto flex w-full max-w-4xl items-end gap-4">
        {step(second, 2, "h-40", "🥈")}
        {step(first, 1, "h-56", "🥇")}
        {step(third, 3, "h-28", "🥉")}
      </div>
      <p className="mt-6 text-center text-xl text-slate-600">Câștigătorii au un cod pe telefon: arătați-l la standul de premii.</p>
    </div>
  );
}
