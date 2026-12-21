"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { answerStyle, type ArenaDist, type ArenaQuestion } from "../answer-style";
import { PRIZE_KEEP_MS, savePrize } from "../prize-store";

type Me = {
  nickname: string;
  points: number;
  rank: number;
  players: number;
  answered: boolean;
  last: { correct: boolean | null; points: number } | null;
  prizeCode: string | null;
};
type State = {
  status: "lobby" | "question" | "reveal" | "leaderboard" | "ended";
  version: number;
  title: string;
  club: string;
  clubLogo: string | null;
  index: number;
  total: number;
  question: ArenaQuestion | null;
  remainingMs: number | null;
  dist: ArenaDist | null;
  me: Me;
  top: { nickname: string; points: number }[] | null;
};
type Saved = { sessionId: string; token: string; nickname: string };

const POLL_MS = 1500;
const key = (pin: string) => `arena:${pin}`;

/** A fan's phone: nickname, then the questions as they come, the result after each one, and the final place. */
export function Player({ pin }: { pin: string }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<State | null>(null);
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState<string | null>(null); // question id answered from this phone
  const deadline = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key(pin));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the device
      if (raw) setSaved(JSON.parse(raw) as Saved);
    } catch {}
    setLoaded(true);
  }, [pin]);

  const poll = useCallback(async () => {
    if (!saved) return;
    const res = await fetch(`/api/arena/state?s=${saved.sessionId}&t=${encodeURIComponent(saved.token)}`, { cache: "no-store" }).catch(() => null);
    if (!res) return setProblem("Fără internet… reîncercăm.");
    const body = await res.json().catch(() => null);
    if (res.status === 404 || body?.kicked || res.status === 403) {
      setState(null);
      setProblem(body?.kicked ? "Ați fost scos din joc de organizator." : "Jocul nu mai este disponibil.");
      if (res.status === 403) {
        localStorage.removeItem(key(pin));
        setSaved(null);
      }
      return;
    }
    if (!res.ok) return setProblem("Reîncercăm…");
    setProblem("");
    const s = body as State;
    deadline.current = s.remainingMs == null ? null : Date.now() + s.remainingMs;
    setState(s);
  }, [saved, pin]);

  useEffect(() => {
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first read right away, then every 1.5 s
    void poll();
    const t = setInterval(poll, POLL_MS);
    return () => clearInterval(t);
  }, [saved, poll]);

  if (!loaded) return null;
  if (!saved) return <NicknameForm pin={pin} onJoined={setSaved} />;

  const answered = state?.me.answered || (state?.question && sent === state.question.id);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-4 pb-6">
      <header className="mb-4 flex items-center gap-3">
        {state?.clubLogo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={state.clubLogo} alt="" className="h-9 w-9 rounded-full border border-slate-200 bg-white object-contain p-0.5" />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-navy">{state?.title ?? "Arena"}</p>
          <p className="truncate text-xs text-slate-500">{saved.nickname}</p>
        </div>
        {state && state.status !== "lobby" && (
          <span className="rounded-full bg-navy px-3 py-1 text-sm font-bold text-white tabular-nums">{state.me.points} p</span>
        )}
      </header>

      {problem && <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{problem}</p>}

      {!state ? (
        <Center>Se încarcă…</Center>
      ) : state.status === "lobby" ? (
        <Center>
          <p className="text-4xl">🏀</p>
          <p className="mt-3 text-xl font-extrabold text-navy">Ești în joc, {state.me.nickname}!</p>
          <p className="mt-2 text-slate-600">Uită-te la ecranul din sală. Prima întrebare apare în curând.</p>
          <p className="mt-6 text-xs text-slate-400">{state.me.players} jucători înscriși</p>
        </Center>
      ) : state.status === "question" && state.question ? (
        answered ? (
          <Center>
            <p className="text-4xl">✅</p>
            <p className="mt-3 text-xl font-extrabold text-navy">Răspuns trimis</p>
            <p className="mt-2 text-slate-600">Așteaptă să se termine timpul…</p>
          </Center>
        ) : (
          <QuestionView
            key={state.question.id}
            q={state.question}
            index={state.index}
            total={state.total}
            deadline={deadline}
            onAnswer={async (a) => {
              const qid = state.question!.id;
              setSent(qid);
              const res = await fetch("/api/arena/answer", {
                method: "POST",
                body: JSON.stringify({ s: saved.sessionId, t: saved.token, q: qid, a }),
              }).catch(() => null);
              const body = await res?.json().catch(() => null);
              if (!res?.ok) {
                setSent(null);
                setProblem(body?.error ?? "Răspunsul nu a ajuns. Încercați din nou.");
              }
              void poll();
            }}
          />
        )
      ) : (state.status === "reveal" || state.status === "leaderboard") && state.question ? (
        <Result state={state} />
      ) : state.status === "ended" ? (
        <Final state={state} pin={pin} sessionId={saved.sessionId} />
      ) : (
        <Center>Așteaptă…</Center>
      )}

      <p className="mt-auto pt-6 text-center text-xs text-slate-400">
        Powered by{" "}
        <Link href="/" className="font-semibold text-slate-500 underline">
          FiveCourt
        </Link>
      </p>
    </main>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center text-center">{children}</div>;
}

function NicknameForm({ pin, onJoined }: { pin: string; onJoined: (s: Saved) => void }) {
  const [nick, setNick] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/fivecourt-logo-full.png" alt="FiveCourt" className="mx-auto mb-8 h-9 w-auto" />
      <form
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const res = await fetch("/api/arena/join", { method: "POST", body: JSON.stringify({ pin, nickname: nick }) }).catch(() => null);
          const body = await res?.json().catch(() => null);
          setBusy(false);
          if (!res?.ok || !body?.token) return setError(body?.error ?? "Nu ne-am putut conecta. Verificați internetul.");
          const s: Saved = { sessionId: body.sessionId, token: body.token, nickname: body.nickname };
          localStorage.setItem(key(pin), JSON.stringify(s));
          onJoined(s);
        }}
      >
        <h1 className="text-2xl font-extrabold text-navy">Alege o poreclă</h1>
        <p className="mt-1 text-sm text-slate-600">Apare pe ecranul din sală. Nu folosiți numele complet.</p>
        <input
          value={nick}
          onChange={(e) => setNick(e.target.value.slice(0, 20))}
          autoFocus
          autoComplete="off"
          placeholder="ex. Tripla23"
          className="mt-5 w-full rounded-2xl border border-slate-300 px-4 py-4 text-xl font-bold text-navy outline-none focus:border-court-orange"
        />
        {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
        <button disabled={nick.trim().length < 2 || busy} className="mt-3 w-full rounded-2xl bg-court-orange-strong px-4 py-4 text-lg font-bold text-white disabled:opacity-40">
          {busy ? "Intrăm…" : "Intră în joc"}
        </button>
        <p className="mt-4 text-xs text-slate-500">Fără cont, fără date personale.</p>
      </form>
    </main>
  );
}

function Countdown({ deadline, limit }: { deadline: React.RefObject<number | null>; limit: number }) {
  const [left, setLeft] = useState(limit);
  useEffect(() => {
    const t = setInterval(() => {
      if (deadline.current != null) setLeft(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    }, 200);
    return () => clearInterval(t);
  }, [deadline]);
  return (
    <span className={`rounded-full px-3 py-1 text-sm font-bold tabular-nums ${left <= 5 ? "bg-red-600 text-white" : "bg-slate-100 text-navy"}`}>
      {left}s
    </span>
  );
}

type AnswerOut = { choices?: number[]; number?: number; order?: number[] };

function QuestionView({
  q,
  index,
  total,
  deadline,
  onAnswer,
}: {
  q: ArenaQuestion;
  index: number;
  total: number;
  deadline: React.RefObject<number | null>;
  onAnswer: (a: AnswerOut) => void;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const [num, setNum] = useState("");
  const [order, setOrder] = useState(q.options.map((o) => o.i));
  const text = new Map(q.options.map((o) => [o.i, o.text]));

  return (
    <section className="flex flex-1 flex-col">
      <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>
          Întrebarea {index + 1} din {total}
        </span>
        <Countdown deadline={deadline} limit={q.timeLimit} />
      </div>
      <h2 className="mb-4 text-xl leading-snug font-extrabold text-navy">{q.prompt}</h2>

      {(q.kind === "choice" || q.kind === "truefalse" || q.kind === "poll") && (
        <>
          {q.multi && <p className="mb-2 text-sm text-slate-600">Sunt mai multe răspunsuri corecte: alege-le pe toate, apoi Trimite.</p>}
          <div className={`grid flex-1 gap-3 ${q.options.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
            {q.options.map((o) => {
              const st = answerStyle(o.i);
              const on = picked.includes(o.i);
              return (
                <button
                  key={o.i}
                  type="button"
                  onClick={() => (q.multi ? setPicked((p) => (on ? p.filter((x) => x !== o.i) : [...p, o.i])) : onAnswer({ choices: [o.i] }))}
                  className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl p-3 text-center text-base font-bold ${st.bg} ${st.text} ${
                    q.multi && on ? "ring-4 ring-navy ring-offset-2" : ""
                  } active:scale-[0.98]`}
                >
                  <span aria-hidden className="text-2xl">
                    {st.shape}
                  </span>
                  <span className="line-clamp-3">{o.text}</span>
                </button>
              );
            })}
          </div>
          {q.multi && (
            <button
              disabled={picked.length === 0}
              onClick={() => onAnswer({ choices: picked })}
              className="mt-4 w-full rounded-2xl bg-navy px-4 py-4 text-lg font-bold text-white disabled:opacity-40"
            >
              Trimite ({picked.length})
            </button>
          )}
        </>
      )}

      {q.kind === "number" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(num.replace(",", "."));
            if (Number.isFinite(n) && num.trim() !== "") onAnswer({ number: n });
          }}
          className="space-y-3"
        >
          <input
            value={num}
            onChange={(e) => setNum(e.target.value.replace(/[^\d.,-]/g, "").slice(0, 12))}
            inputMode="decimal"
            autoFocus
            placeholder="Răspunsul tău"
            className="w-full rounded-2xl border border-slate-300 px-4 py-5 text-center text-3xl font-extrabold text-navy tabular-nums outline-none focus:border-court-orange"
          />
          <button disabled={num.trim() === ""} className="w-full rounded-2xl bg-court-orange-strong px-4 py-4 text-lg font-bold text-white disabled:opacity-40">
            Trimite
          </button>
          <p className="text-center text-xs text-slate-500">Cel mai apropiat răspuns primește cele mai multe puncte.</p>
        </form>
      )}

      {q.kind === "order" && (
        <>
          <p className="mb-2 text-sm text-slate-600">Mută variantele cu săgețile, de sus (primul) în jos (ultimul).</p>
          <ol className="space-y-2">
            {order.map((i, pos) => (
              <li key={i} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2">
                <span className="w-6 text-center font-extrabold text-slate-400 tabular-nums">{pos + 1}</span>
                <span className="min-w-0 flex-1 font-semibold text-navy">{text.get(i)}</span>
                <button
                  type="button"
                  aria-label="Mai sus"
                  disabled={pos === 0}
                  onClick={() => setOrder((o) => swap(o, pos, pos - 1))}
                  className="h-11 w-11 rounded-xl bg-slate-100 text-lg font-bold disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="Mai jos"
                  disabled={pos === order.length - 1}
                  onClick={() => setOrder((o) => swap(o, pos, pos + 1))}
                  className="h-11 w-11 rounded-xl bg-slate-100 text-lg font-bold disabled:opacity-30"
                >
                  ↓
                </button>
              </li>
            ))}
          </ol>
          <button onClick={() => onAnswer({ order })} className="mt-4 w-full rounded-2xl bg-court-orange-strong px-4 py-4 text-lg font-bold text-white">
            Trimite ordinea
          </button>
        </>
      )}
    </section>
  );
}

const swap = (a: number[], i: number, j: number) => {
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
};

function Result({ state }: { state: State }) {
  const q = state.question!;
  const last = state.me.last;
  const poll = q.kind === "poll";
  return (
    <Center>
      {poll ? (
        <>
          <p className="text-4xl">📊</p>
          <p className="mt-3 text-xl font-extrabold text-navy">Mulțumim pentru vot!</p>
        </>
      ) : !last ? (
        <>
          <p className="text-4xl">⏱️</p>
          <p className="mt-3 text-xl font-extrabold text-navy">N-ai răspuns la timp</p>
        </>
      ) : last.correct ? (
        <>
          <p className="text-5xl">🎉</p>
          <p className="mt-3 text-2xl font-extrabold text-emerald-700">{q.kind === "number" ? "Foarte aproape!" : "Corect!"}</p>
          <p className="mt-1 text-lg font-bold text-navy tabular-nums">+{last.points} puncte</p>
        </>
      ) : (
        <>
          <p className="text-5xl">😬</p>
          <p className="mt-3 text-2xl font-extrabold text-red-700">Greșit</p>
          {last.points > 0 && <p className="mt-1 text-lg font-bold text-navy tabular-nums">+{last.points} puncte (parțial)</p>}
        </>
      )}
      {q.kind === "number" && q.numberAnswer != null && (
        <p className="mt-3 text-slate-600">
          Răspunsul corect: <b className="tabular-nums">{q.numberAnswer}</b>
        </p>
      )}
      <p className="mt-6 rounded-2xl bg-white px-5 py-3 text-slate-700 shadow-sm">
        Ești pe locul <b className="text-navy tabular-nums">{state.me.rank}</b> din {state.me.players}
      </p>
    </Center>
  );
}

function Final({ state, pin, sessionId }: { state: State; pin: string; sessionId: string }) {
  const { rank, points, prizeCode, players, nickname } = state.me;
  // remember the win on this phone, so the code is still at hand after leaving this page
  useEffect(() => {
    if (prizeCode) savePrize({ pin, sessionId, code: prizeCode, nickname, place: rank, title: state.title, club: state.club });
  }, [prizeCode, pin, sessionId, nickname, rank, state.title, state.club]);
  return (
    <Center>
      <p className="text-5xl">{rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "🏁"}</p>
      <p className="mt-3 text-2xl font-extrabold text-navy">
        Locul {rank} din {players}
      </p>
      <p className="mt-1 text-slate-600 tabular-nums">{points} puncte</p>
      {prizeCode && (
        <div className="mt-6 w-full rounded-3xl border-2 border-court-orange bg-orange-50 p-5">
          <p className="text-sm font-bold text-court-orange uppercase">Ai câștigat un premiu!</p>
          <p className="mt-2 text-4xl font-extrabold tracking-[0.25em] text-navy">{prizeCode}</p>
          <p className="mt-2 text-sm text-slate-700">
            Arată acest cod la standul de premii. Rămâne salvat pe acest telefon {PRIZE_KEEP_MS / 3_600_000} ore: îl găsești sus pe
            orice pagină FiveCourt, chiar dacă închizi jocul.
          </p>
        </div>
      )}
      <Link href="/" className="mt-8 rounded-2xl bg-navy px-5 py-3 font-bold text-white">
        Rezultate și echipe pe FiveCourt →
      </Link>
    </Center>
  );
}
