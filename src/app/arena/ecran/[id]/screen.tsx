"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import "../../arena.css";
import { answerStyle, type ArenaDist, type ArenaQuestion } from "../../answer-style";
import { useSecondsLeft } from "../../use-host";

type ScreenState = {
  status: "lobby" | "question" | "reveal" | "leaderboard" | "ended";
  version: number;
  title: string;
  club: string;
  clubLogo: string | null;
  index: number;
  total: number;
  question: ArenaQuestion | null;
  remainingMs: number | null;
  answered: number;
  playerCount: number;
  players: { id: string; nickname: string }[];
  dist: ArenaDist | null;
  top: { id: string; nickname: string; points: number }[];
};

/** Polls the public screen state; the server moves the game on, the screen only shows it. */
function useScreen(sessionId: string) {
  const [state, setState] = useState<ScreenState | null>(null);
  const [error, setError] = useState("");
  const deadline = useRef<number | null>(null);
  const load = useCallback(async () => {
    const res = await fetch(`/api/arena/screen?s=${sessionId}`, { cache: "no-store" }).catch(() => null);
    if (!res) return setError("Reconectare…");
    if (!res.ok) return setError(res.status === 404 ? "Sesiunea nu mai există." : "Reconectare…");
    setError("");
    const s = (await res.json()) as ScreenState;
    deadline.current = s.remainingMs == null ? null : Date.now() + s.remainingMs;
    setState(s);
  }, [sessionId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first read right away, then on a timer
    void load();
    const t = setInterval(load, 1000);
    return () => clearInterval(t);
  }, [load]);
  return { state, error, deadline };
}

/** Hide the mouse pointer when it has not moved for a while (the laptop is connected to the arena screen). */
function useIdleCursor() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), 2500);
    };
    wake();
    window.addEventListener("mousemove", wake);
    return () => {
      clearTimeout(t);
      window.removeEventListener("mousemove", wake);
    };
  }, []);
  return idle;
}

/**
 * The big screen in the gym. No buttons: whoever holds the phone remote runs the game,
 * the laptop only shows it. A click anywhere switches to full screen.
 */
export function Screen({ sessionId, qrSvg }: { sessionId: string; qrSvg: string }) {
  const { state, error, deadline } = useScreen(sessionId);
  const left = useSecondsLeft(deadline);
  const idle = useIdleCursor();
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => {});
  };

  const playing = state && state.status !== "lobby" && state.status !== "ended";
  return (
    <div className={`ar-stage flex min-h-dvh flex-col text-navy select-none ${idle ? "cursor-none" : ""}`} onClick={toggleFull}>
      <div aria-hidden className="ar-blob ar-blob-a" />
      <div aria-hidden className="ar-blob ar-blob-b" />
      <div aria-hidden className="ar-blob ar-blob-c" />
      <CourtLines />

      <header className="flex items-center gap-5 px-[3vw] pt-[2.5vh]">
        {state?.clubLogo && (
          <span className="flex h-[9vh] w-[9vh] shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow-lg ring-1 ring-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={state.clubLogo} alt="" className="h-full w-full object-contain" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[3.2vh] leading-tight font-extrabold">{state?.title ?? "Arena"}</p>
          {state?.club && <p className="text-[2vh] font-semibold text-slate-500">{state.club}</p>}
        </div>
        {playing && (
          <div className="flex items-center gap-2 rounded-full bg-navy px-5 py-2 text-[2.4vh] font-extrabold text-white tabular-nums shadow-lg">
            {state.index + 1}
            <span className="text-white/50">/</span>
            {state.total}
          </div>
        )}
        {playing && (
          <div className="flex items-center gap-3 rounded-2xl bg-white/90 p-2 pr-4 shadow-lg ring-1 ring-slate-200">
            <div className="h-[10vh] w-[10vh] [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
            <span className="text-[1.8vh] leading-tight font-bold text-slate-600">
              Intră
              <br />
              și tu!
            </span>
          </div>
        )}
      </header>

      <main className="flex flex-1 flex-col px-[3vw] py-[2.5vh]">
        {!state ? (
          <div className="flex flex-1 items-center justify-center text-[4vh] font-bold text-slate-400">{error || "Se încarcă…"}</div>
        ) : (
          <div key={`${state.status}-${state.index}`} className="flex flex-1 flex-col">
            {state.status === "lobby" && <Lobby state={state} qrSvg={qrSvg} />}
            {state.status === "question" && state.question && <Question state={state} left={left} />}
            {state.status === "reveal" && state.question && <Reveal state={state} />}
            {state.status === "leaderboard" && <Board state={state} />}
            {state.status === "ended" && <Podium state={state} />}
          </div>
        )}
      </main>

      <footer className="flex items-center gap-4 px-[3vw] pb-[2vh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/fivecourt-logo-full.png" alt="FiveCourt" className="h-[3.6vh] w-auto" />
        <span className="text-[1.8vh] font-semibold text-slate-500">Cinci pe teren. Tot meciul sincronizat.</span>
        <span className="flex-1" />
        {error && state && <span className="rounded-full bg-amber-100 px-3 py-1 text-[1.6vh] font-semibold text-amber-800">{error}</span>}
        {!full && !idle && <span className="ar-fade text-[1.6vh] text-slate-400">Click oriunde pentru ecran complet</span>}
      </footer>
    </div>
  );
}

/** Faint court markings in the background. */
function CourtLines() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-[0.07]" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
      <g fill="none" stroke="#0A1628" strokeWidth="6">
        <line x1="800" y1="0" x2="800" y2="900" />
        <circle cx="800" cy="450" r="150" />
        <circle cx="800" cy="450" r="40" />
        <path d="M0 120 H260 A330 330 0 0 1 260 780 H0" />
        <path d="M1600 120 H1340 A330 330 0 0 0 1340 780 H1600" />
        <rect x="0" y="330" width="300" height="240" />
        <rect x="1300" y="330" width="300" height="240" />
      </g>
    </svg>
  );
}

function Lobby({ state, qrSvg }: { state: ScreenState; qrSvg: string }) {
  return (
    <div className="grid flex-1 items-center gap-[4vw] lg:grid-cols-[auto_1fr]">
      <div className="ar-zoom-in mx-auto flex flex-col items-center">
        <div className="ar-qr-glow rounded-[2rem]">
          <div className="w-[min(50vh,46vw)] rounded-[2rem] bg-white p-[2vh] shadow-2xl [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
        </div>
        <p className="ar-gradient-text mt-[3vh] text-center text-[5vh] leading-tight font-extrabold">Scanează și joacă!</p>
        <p className="mt-1 text-center text-[2.4vh] font-semibold text-slate-500">Fără cont · doar o poreclă · premii pentru primii 3</p>
      </div>
      <div className="min-w-0">
        <p className="text-[2.6vh] font-bold tracking-[0.2em] text-slate-500 uppercase">În arenă</p>
        <p className="flex items-baseline gap-4">
          <span key={state.playerCount} className="ar-bump inline-block text-[16vh] leading-none font-extrabold tabular-nums">
            {state.playerCount}
          </span>
          <span className="text-[4vh] font-bold text-slate-500">{state.playerCount === 1 ? "jucător" : "jucători"}</span>
        </p>
        <ul className="mt-[3vh] flex max-h-[38vh] flex-wrap content-start gap-3 overflow-hidden">
          {state.players.map((p, i) => (
            <li
              key={p.id}
              className="ar-pop-in rounded-full bg-white px-5 py-2 text-[2.6vh] font-bold shadow-md ring-1 ring-slate-200"
              style={{ "--ar-tilt": `${((i * 37) % 9) - 4}deg` } as CSSProperties}
            >
              {p.nickname}
            </li>
          ))}
        </ul>
        <p className="mt-[3vh] text-[2.6vh] font-semibold text-slate-500">
          <span className="ar-bounce mr-2">🏀</span> Așteptăm startul…
        </p>
      </div>
    </div>
  );
}

const RING_R = 54;
const RING_LEN = 2 * Math.PI * RING_R;

function Countdown({ total, left }: { total: number; left: number | null }) {
  // the ring starts where the question is now (the screen may join mid-question) and empties by itself
  const [start] = useState(() => (left == null ? total : left));
  const hurry = left != null && left <= 5;
  return (
    <div className={`ar-countdown relative h-[17vh] w-[17vh] shrink-0 ${hurry ? "ar-hurry" : ""}`}>
      <svg viewBox="0 0 120 120" className="h-full w-full">
        <circle className="ar-track" cx="60" cy="60" r={RING_R} fill="white" strokeWidth="10" />
        <circle
          className="ar-bar"
          cx="60"
          cy="60"
          r={RING_R}
          fill="none"
          strokeWidth="10"
          strokeDasharray={RING_LEN}
          style={
            {
              "--ar-len": RING_LEN,
              "--ar-from": RING_LEN * (1 - start / Math.max(1, total)),
              animationDuration: `${start}s`,
            } as CSSProperties
          }
        />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-[7vh] font-extrabold tabular-nums ${hurry ? "text-red-600" : ""}`}>
        {left ?? total}
      </span>
    </div>
  );
}

function Question({ state, left }: { state: ScreenState; left: number | null }) {
  const q = state.question!;
  const pct = state.playerCount ? Math.min(100, (state.answered / state.playerCount) * 100) : 0;
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-[3vw]">
        <h1 className="ar-zoom-in flex-1 text-[6vh] leading-[1.1] font-extrabold">{q.prompt}</h1>
        <Countdown total={q.timeLimit} left={left} />
      </div>
      {q.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={q.image} alt="" className="ar-zoom-in mx-auto mt-[2vh] max-h-[30vh] rounded-3xl object-contain shadow-xl" />
      )}
      <Options q={q} dist={null} reveal={false} />
      <div className="mt-[2.5vh] flex items-center gap-4">
        <div className="h-[1.6vh] flex-1 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-court-orange transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-[3vh] font-extrabold tabular-nums">
          {state.answered} <span className="text-slate-400">/ {state.playerCount}</span>
          <span className="ml-2 text-[2.2vh] font-semibold text-slate-500">au răspuns</span>
        </p>
      </div>
    </div>
  );
}

function Options({ q, dist, reveal }: { q: ArenaQuestion; dist: ArenaDist | null; reveal: boolean }) {
  if (q.kind === "number") {
    return reveal ? null : (
      <p className="ar-rise mt-[6vh] text-center text-[4.5vh] font-bold text-slate-500">🔢 Scrieți un număr pe telefon. Cel mai aproape câștigă!</p>
    );
  }
  if (q.kind === "order") {
    const text = new Map(q.options.map((o) => [o.i, o.text]));
    const list = reveal && q.rightOrder ? q.rightOrder.map((i) => ({ i, text: text.get(i)! })) : q.options;
    return (
      <ol className="mt-[3vh] grid gap-[1.6vh]">
        {list.map((o, pos) => (
          <li
            key={o.i}
            className={`ar-rise flex items-center gap-5 rounded-3xl px-[2vw] py-[2vh] text-[3.6vh] font-bold shadow-md ${reveal ? "bg-emerald-600 text-white" : "bg-white"}`}
            style={{ animationDelay: `${pos * 110}ms` }}
          >
            {reveal && <span className="ar-check tabular-nums">{pos + 1}.</span>}
            {o.text}
          </li>
        ))}
      </ol>
    );
  }
  const counts = dist?.counts ?? [];
  const max = Math.max(1, ...counts);
  return (
    <div className={`mt-[3vh] grid flex-1 gap-[2vh] ${q.options.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {q.options.map((o, pos) => {
        const st = answerStyle(o.i);
        const right = reveal && q.kind !== "poll" && q.correct?.includes(o.i);
        const wrong = reveal && q.kind !== "poll" && !right;
        return (
          <div
            key={o.i}
            className={`ar-rise relative flex min-h-[12vh] items-center gap-5 overflow-hidden rounded-[1.75rem] px-[2vw] py-[2vh] shadow-lg ${st.bg} ${st.text} ${
              right ? "ar-right" : ""
            } ${wrong ? "ar-wrong" : ""}`}
            style={{ animationDelay: right ? undefined : `${pos * 90}ms` }}
          >
            <span aria-hidden className="text-[5vh] leading-none">
              {st.shape}
            </span>
            <span className="relative z-10 flex-1 text-[3.6vh] leading-tight font-bold">{o.text}</span>
            {reveal && (
              <span className="relative z-10 flex items-center gap-2 text-[4vh] font-extrabold tabular-nums">
                {right && <span className="ar-check">✓</span>}
                {counts[o.i] ?? 0}
              </span>
            )}
            {reveal && (
              <span
                aria-hidden
                className="ar-bar-grow absolute inset-y-0 left-0 bg-white/20"
                style={{ width: `${((counts[o.i] ?? 0) / max) * 100}%` }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Counts up to the right number (number questions). */
function CountUp({ to }: { to: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 1200);
      setShown(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{shown}</>;
}

function Reveal({ state }: { state: ScreenState }) {
  const q = state.question!;
  const d = state.dist;
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="text-[4.6vh] leading-tight font-extrabold">{q.prompt}</h1>
      {q.kind === "number" ? (
        <div className="ar-zoom-in mt-[4vh] text-center">
          <p className="text-[3vh] font-semibold text-slate-500">Răspunsul corect</p>
          <p className="text-[18vh] leading-none font-extrabold text-emerald-600 tabular-nums">
            {q.numberAnswer != null ? <CountUp to={q.numberAnswer} /> : "–"}
          </p>
          {d?.closest && (
            <p className="ar-rise mt-[3vh] text-[3.6vh] text-slate-600" style={{ animationDelay: "900ms" }}>
              Cel mai aproape: <b className="text-navy">{d.closest.nickname}</b> ({d.closest.value})
            </p>
          )}
        </div>
      ) : (
        <Options q={q} dist={d} reveal />
      )}
      {q.kind !== "poll" && d && (
        <p className="ar-rise mt-[2.5vh] text-right text-[3vh] font-extrabold tabular-nums" style={{ animationDelay: "600ms" }}>
          <span className="text-emerald-600">{d.right}</span> din {d.answered} au răspuns corect
        </p>
      )}
      {q.kind === "poll" && d && <p className="ar-rise mt-[2.5vh] text-right text-[3vh] font-bold text-slate-500">Sondaj · {d.answered} voturi</p>}
    </div>
  );
}

function Board({ state }: { state: ScreenState }) {
  return (
    <div className="mx-auto flex w-full max-w-[70vw] flex-1 flex-col justify-center">
      <h1 className="ar-zoom-in mb-[3vh] text-center text-[6vh] font-extrabold">
        <span className="ar-gradient-text">Clasament</span>
      </h1>
      <ol className="space-y-[1.4vh]">
        {state.top.map((r, i) => (
          <li
            key={r.id}
            className={`ar-slide-in flex items-center gap-[2vw] rounded-3xl px-[2.4vw] py-[1.8vh] text-[3.6vh] font-bold shadow-md ${
              i === 0 ? "ar-shine bg-court-orange text-white" : i < 3 ? "bg-navy text-white" : "bg-white"
            }`}
            style={{ animationDelay: `${(state.top.length - i) * 110}ms` }}
          >
            <span className="w-[4vw] tabular-nums">{i + 1}.</span>
            <span className="flex-1 truncate">{r.nickname}</span>
            <span className="tabular-nums">{r.points}</span>
          </li>
        ))}
      </ol>
      {state.top.length === 0 && <p className="text-center text-[3vh] text-slate-500">Încă nimeni nu are puncte.</p>}
    </div>
  );
}

const CONFETTI = ["#FF5E1A", "#0A1628", "#F59E0B", "#10B981", "#3B82F6", "#E11D48"];

function Podium({ state }: { state: ScreenState }) {
  // only fans who scored stand on the podium (the same ones who get a prize code)
  const [first, second, third] = state.top.filter((r) => r.points > 0);
  const step = (r: ScreenState["top"][number] | undefined, place: number, h: string, medal: string, delay: number) => (
    <div className="flex w-1/3 flex-col items-center justify-end">
      {r && (
        <div className="ar-drop flex flex-col items-center" style={{ animationDelay: `${delay + 700}ms` }}>
          <p className="text-[8vh] leading-none">{medal}</p>
          <p className="mt-2 max-w-full truncate text-[4.4vh] font-extrabold">{r.nickname}</p>
          <p className="text-[2.8vh] font-semibold text-slate-500 tabular-nums">{r.points} puncte</p>
        </div>
      )}
      <div
        className={`ar-podium mt-[1.5vh] flex w-full items-start justify-center rounded-t-[2rem] pt-[2vh] text-[7vh] font-extrabold text-white shadow-2xl ${h} ${
          place === 1 ? "bg-court-orange" : "bg-navy"
        }`}
        style={{ animationDelay: `${delay}ms` }}
      >
        {place}
      </div>
    </div>
  );
  return (
    <div className="relative flex flex-1 flex-col">
      {Array.from({ length: 70 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className="ar-confetti"
          style={
            {
              left: `${(i * 53) % 100}%`,
              background: CONFETTI[i % CONFETTI.length],
              animationDuration: `${3.2 + ((i * 7) % 10) / 4}s`,
              animationDelay: `${((i * 13) % 40) / 10}s`,
              "--ar-sway": `${((i * 29) % 160) - 80}px`,
            } as CSSProperties
          }
        />
      ))}
      <h1 className="ar-zoom-in text-center text-[7vh] font-extrabold">
        <span className="ar-gradient-text">Câștigătorii!</span>
      </h1>
      <div className="mx-auto mt-auto flex w-full max-w-[70vw] items-end gap-[1.5vw]">
        {step(second, 2, "h-[24vh]", "🥈", 400)}
        {step(first, 1, "h-[34vh]", "🥇", 800)}
        {step(third, 3, "h-[16vh]", "🥉", 0)}
      </div>
      <p className="ar-fade mt-[2.5vh] text-center text-[2.6vh] font-semibold text-slate-600" style={{ animationDelay: "2s" }}>
        Câștigătorii au un cod pe telefon: arătați-l la standul de premii.
      </p>
    </div>
  );
}
