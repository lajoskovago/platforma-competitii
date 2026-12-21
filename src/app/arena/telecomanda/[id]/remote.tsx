"use client";

import Link from "next/link";
import { NEXT_LABEL, nextAction, useHost, useSecondsLeft } from "../../use-host";

const STATUS: Record<string, string> = {
  lobby: "Se adună jucătorii",
  question: "Întrebare în desfășurare",
  reveal: "Se arată răspunsul",
  leaderboard: "Clasament",
  ended: "Joc încheiat",
};

/** Phone remote: one big button for the next step, the room at a glance, removing players, the prize codes. */
export function Remote({ sessionId }: { sessionId: string }) {
  const { state, error, deadline, act } = useHost(sessionId, 1500);
  const left = useSecondsLeft(deadline);
  if (!state) return <p className="p-6 text-center text-slate-500">{error || "Se încarcă…"}</p>;
  const a = nextAction(state);
  const last = state.status === "leaderboard" && state.index + 1 >= state.total;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-5">
      <header>
        <p className="text-xs font-bold text-court-orange uppercase">Telecomandă</p>
        <h1 className="text-xl font-extrabold text-navy">{state.title}</h1>
        <p className="text-sm text-slate-500">
          {STATUS[state.status]}
          {state.status !== "lobby" && state.status !== "ended" && ` · întrebarea ${state.index + 1} din ${state.total}`}
        </p>
      </header>
      {error && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>}

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="jucători" value={state.players.length} />
        <Stat label="au răspuns" value={state.status === "question" ? state.answered : "–"} />
        <Stat label="secunde" value={state.status === "question" ? (left ?? "–") : "–"} />
      </div>

      {state.question && state.status !== "ended" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="font-bold text-navy">{state.question.prompt}</p>
          <p className="mt-1 text-sm text-slate-600">
            Răspuns:{" "}
            {state.question.kind === "number"
              ? state.question.numberAnswer
              : state.question.kind === "poll"
                ? "sondaj"
                : state.question.kind === "order"
                  ? "ordinea din editor"
                  : state.question.options
                      .filter((o) => state.question!.correct?.includes(o.i))
                      .map((o) => o.text)
                      .join(", ")}
          </p>
        </div>
      )}

      {a ? (
        <button onClick={() => act(a, { v: state.version })} className="rounded-3xl bg-court-orange-strong px-4 py-6 text-2xl font-extrabold text-white active:scale-[0.99]">
          {last ? "Podiumul" : NEXT_LABEL[state.status]} →
        </button>
      ) : null}

      {state.status === "ended" ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 font-bold text-navy">Premii · verificați codul de pe telefonul câștigătorului</h2>
          <ol className="space-y-2">
            {state.top.slice(0, 3).map((r, i) => (
              <li key={r.id} className="flex items-center gap-3">
                <span className="w-6 font-bold tabular-nums">{i + 1}.</span>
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
          <button onClick={() => confirm("Închei jocul acum? Se afișează podiumul.") && act("end")} className="rounded-2xl border border-red-200 bg-white px-4 py-3 font-semibold text-red-700">
            Încheie jocul
          </button>
          <Link href={`/arena/ecran/${sessionId}`} target="_blank" className="text-center text-sm font-semibold text-navy underline">
            Deschide ecranul (pe laptopul din sală)
          </Link>
        </>
      )}

      {state.players.length > 0 && state.status !== "ended" && (
        <details className="rounded-2xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer font-semibold text-navy">Jucători ({state.players.length}) · scoate o poreclă nepotrivită</summary>
          <ul className="mt-3 divide-y divide-slate-100">
            {state.players.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-2">
                <span className="flex-1 truncate">{p.nickname}</span>
                <button onClick={() => confirm(`Scoți „${p.nickname}” din joc?`) && act("kick", { player: p.id })} className="px-2 py-1 text-sm font-semibold text-red-700">
                  Scoate
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white py-3">
      <p className="text-2xl font-extrabold text-navy tabular-nums">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
