"use client";

import type { CSSProperties } from "react";
import "../arena.css";
import { answerStyle, type ArenaDist, type ArenaQuestion } from "../answer-style";
import { Confetti, Countdown, CountUp, type ScreenState } from "./screen-shared";

/**
 * Layout for the cube hanging over the court: almost square faces (4:3, 5:4) seen from 20–40 m.
 * Few words, everything sized on the shorter side of the face (vmin), dark background (a white LED
 * face glares in a dark arena), answer colours + shapes as big blocks. Fans read details on their phones.
 */
export function CubeStage({
  state,
  error,
  left,
  qrSvg,
  idle,
  full,
  onClick,
}: {
  state: ScreenState | null;
  error: string;
  left: number | null;
  qrSvg: string;
  idle: boolean;
  full: boolean;
  onClick: () => void;
}) {
  const playing = state && state.status !== "lobby" && state.status !== "ended";
  return (
    <div className={`ar-cube flex h-dvh flex-col overflow-hidden text-white select-none ${idle ? "cursor-none" : ""}`} onClick={onClick}>
      <div aria-hidden className="ar-blob ar-blob-a" />
      <div aria-hidden className="ar-blob ar-blob-c" />

      <header className="flex items-center gap-[2.5vmin] px-[3.5vmin] pt-[3vmin]">
        {state?.clubLogo && (
          <span className="flex h-[12vmin] w-[12vmin] shrink-0 items-center justify-center rounded-[2.5vmin] bg-white p-[1vmin] shadow-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={state.clubLogo} alt="" className="h-full w-full object-contain" />
          </span>
        )}
        <p className={`min-w-0 flex-1 truncate leading-tight ${state?.clubSport ? "font-sport text-[5.6vmin] tracking-wide uppercase" : "text-[4.2vmin] font-extrabold"}`}>
          {state?.title ?? "Arena"}
        </p>
        {playing && (
          <span className="rounded-full bg-court-orange px-[2.5vmin] py-[0.8vmin] text-[5vmin] font-extrabold tabular-nums shadow-xl">
            {state.index + 1}/{state.total}
          </span>
        )}
      </header>

      <main className="flex min-h-0 flex-1 flex-col px-[3.5vmin] py-[2.5vmin]">
        {!state ? (
          <div className="flex flex-1 items-center justify-center text-[6vmin] font-bold text-white/50">{error || "Se încarcă…"}</div>
        ) : (
          <div key={`${state.status}-${state.index}`} className="flex min-h-0 flex-1 flex-col">
            {state.status === "lobby" && <CubeLobby state={state} qrSvg={qrSvg} />}
            {state.status === "question" && state.question && <CubeQuestion state={state} left={left} />}
            {state.status === "reveal" && state.question && <CubeReveal state={state} />}
            {state.status === "leaderboard" && <CubeBoard state={state} qrSvg={qrSvg} />}
            {state.status === "ended" && <CubePodium state={state} />}
          </div>
        )}
      </main>

      <footer className="flex items-center justify-center gap-[2vmin] px-[3.5vmin] pb-[2.5vmin]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/fivecourt-logo-full-white.png" alt="FiveCourt" className="h-[4.5vmin] w-auto" />
        {error && state && <span className="rounded-full bg-amber-400 px-[1.5vmin] py-[0.4vmin] text-[2.4vmin] font-bold text-navy">{error}</span>}
        {!full && !idle && <span className="ar-fade text-[2vmin] text-white/50">Click oriunde pentru ecran complet</span>}
      </footer>
    </div>
  );
}

/** Shorter questions get bigger letters (the cube face is small seen from the stands). */
function promptSize(text: string) {
  if (text.length <= 40) return "text-[8vmin]";
  if (text.length <= 80) return "text-[6.5vmin]";
  if (text.length <= 130) return "text-[5.4vmin]";
  return "text-[4.6vmin]";
}

function CubeLobby({ state, qrSvg }: { state: ScreenState; qrSvg: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
      <div className="ar-qr-glow ar-zoom-in rounded-[3vmin]">
        <div
          className="h-[min(56vmin,52vh)] w-[min(56vmin,52vh)] rounded-[3vmin] bg-white p-[2vmin] shadow-2xl [&_svg]:h-full [&_svg]:w-full"
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />
      </div>
      <p className="mt-[3vmin] text-center text-[8vmin] leading-none font-extrabold tracking-wide uppercase">
        Scanează <span className="text-court-orange">și joacă!</span>
      </p>
      <p className="mt-[2vmin] flex items-baseline gap-[1.5vmin] text-[4.5vmin] font-bold text-white/70">
        <span key={state.playerCount} className="ar-bump inline-block text-[9vmin] leading-none font-extrabold text-white tabular-nums">
          {state.playerCount}
        </span>
        {state.playerCount === 1 ? "jucător" : "jucători"} · premii pentru primii 3
      </p>
    </div>
  );
}

function CubeQuestion({ state, left }: { state: ScreenState; left: number | null }) {
  const q = state.question!;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start gap-[3vmin]">
        <h1 className={`ar-zoom-in line-clamp-4 flex-1 leading-[1.05] font-extrabold ${promptSize(q.prompt)}`}>{q.prompt}</h1>
        <Countdown total={q.timeLimit} left={left} size="h-[20vmin] w-[20vmin]" numberSize="text-[9vmin]" />
      </div>
      {q.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={q.image} alt="" className="ar-zoom-in mx-auto mt-[2vmin] max-h-[24vh] min-h-0 rounded-[2vmin] object-contain shadow-xl" />
      )}
      <CubeOptions q={q} dist={null} reveal={false} />
      <p className="mt-[2vmin] text-center text-[4vmin] font-extrabold tabular-nums text-white/80">
        {state.answered} / {state.playerCount} <span className="font-semibold text-white/50">au răspuns</span>
      </p>
    </div>
  );
}

function CubeOptions({ q, dist, reveal }: { q: ArenaQuestion; dist: ArenaDist | null; reveal: boolean }) {
  if (q.kind === "number") {
    return reveal ? null : (
      <div className="ar-rise flex flex-1 flex-col items-center justify-center text-center">
        <p className="text-[16vmin] leading-none">🔢</p>
        <p className="mt-[2vmin] text-[6vmin] leading-tight font-extrabold">Scrie un număr pe telefon!</p>
      </div>
    );
  }
  if (q.kind === "order") {
    const text = new Map(q.options.map((o) => [o.i, o.text]));
    const list = reveal && q.rightOrder ? q.rightOrder.map((i) => ({ i, text: text.get(i)! })) : q.options;
    return (
      <ol className="mt-[2.5vmin] grid flex-1 content-center gap-[1.6vmin]">
        {list.map((o, pos) => (
          <li
            key={o.i}
            className={`ar-rise flex items-center gap-[2vmin] rounded-[2vmin] px-[3vmin] py-[1.8vmin] text-[5vmin] leading-tight font-extrabold ${
              reveal ? "bg-emerald-500 text-white" : "bg-white/10 text-white"
            }`}
            style={{ animationDelay: `${pos * 110}ms` }}
          >
            {reveal && <span className="ar-check tabular-nums">{pos + 1}.</span>}
            <span className="line-clamp-2">{o.text}</span>
          </li>
        ))}
      </ol>
    );
  }
  const counts = dist?.counts ?? [];
  const total = Math.max(1, counts.reduce((a, b) => a + b, 0));
  const many = q.options.length > 4;
  return (
    <div className={`mt-[2.5vmin] grid min-h-0 flex-1 gap-[2vmin] ${q.options.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {q.options.map((o, pos) => {
        const st = answerStyle(o.i);
        const right = reveal && q.kind !== "poll" && q.correct?.includes(o.i);
        const wrong = reveal && q.kind !== "poll" && !right;
        const pct = Math.round(((counts[o.i] ?? 0) / total) * 100);
        return (
          <div
            key={o.i}
            className={`ar-rise relative flex min-h-0 items-center gap-[2vmin] overflow-hidden rounded-[2.5vmin] px-[2.5vmin] py-[1.5vmin] shadow-2xl ${st.bg} ${st.text} ${
              right ? "ar-right" : ""
            } ${wrong ? "ar-wrong" : ""}`}
            style={{ animationDelay: right ? undefined : `${pos * 90}ms` }}
          >
            <span aria-hidden className={`leading-none ${many ? "text-[7vmin]" : "text-[10vmin]"}`}>
              {st.shape}
            </span>
            <span className={`relative z-10 line-clamp-3 flex-1 leading-[1.1] font-extrabold ${many ? "text-[4vmin]" : "text-[5vmin]"}`}>{o.text}</span>
            {reveal && (
              <span className="relative z-10 flex flex-col items-end text-[5.5vmin] leading-none font-extrabold tabular-nums">
                {right && <span className="ar-check text-[7vmin]">✓</span>}
                {pct}%
              </span>
            )}
            {reveal && <span aria-hidden className="ar-bar-grow absolute inset-y-0 left-0 bg-white/25" style={{ width: `${pct}%` }} />}
          </div>
        );
      })}
    </div>
  );
}

function CubeReveal({ state }: { state: ScreenState }) {
  const q = state.question!;
  const d = state.dist;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="line-clamp-2 text-[5vmin] leading-tight font-extrabold text-white/80">{q.prompt}</h1>
      {q.kind === "number" ? (
        <div className="ar-zoom-in flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-[4.5vmin] font-bold text-white/60">Răspunsul corect</p>
          <p className="text-[30vmin] leading-none font-extrabold text-emerald-400 tabular-nums">
            {q.numberAnswer != null ? <CountUp to={q.numberAnswer} /> : "–"}
          </p>
          {d?.closest && (
            <p className="ar-rise mt-[2vmin] text-[5vmin] font-bold" style={{ animationDelay: "900ms" }}>
              Cel mai aproape: <span className="text-court-orange">{d.closest.nickname}</span>
            </p>
          )}
        </div>
      ) : (
        <CubeOptions q={q} dist={d} reveal />
      )}
      {q.kind !== "poll" && d && (
        <p className="ar-rise mt-[2vmin] text-center text-[5vmin] font-extrabold tabular-nums" style={{ animationDelay: "600ms" }}>
          <span className="text-emerald-400">{d.right}</span> din {d.answered} au răspuns corect
        </p>
      )}
      {q.kind === "poll" && d && <p className="ar-rise mt-[2vmin] text-center text-[4.5vmin] font-bold text-white/60">Sondaj · {d.answered} voturi</p>}
    </div>
  );
}

function CubeBoard({ state, qrSvg }: { state: ScreenState; qrSvg: string }) {
  const top = state.top.slice(0, 5);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-[2vmin]">
        <h1 className="ar-zoom-in flex-1 text-[8vmin] leading-none font-extrabold tracking-wide uppercase">
          <span className="ar-gradient-text">Clasament</span>
        </h1>
        <p className="text-right text-[3.4vmin] leading-tight font-extrabold">
          Intră și tu
          <br />
          <span className="text-court-orange">în joc!</span>
        </p>
        <div className="h-[13vmin] w-[13vmin] shrink-0 rounded-[1.5vmin] bg-white p-[0.7vmin] [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
      </div>
      <ol className="mt-[2.5vmin] flex min-h-0 flex-1 flex-col justify-center gap-[1.6vmin]">
        {top.map((r, i) => (
          <li
            key={r.id}
            className={`ar-slide-in flex items-center gap-[2.5vmin] rounded-[2vmin] px-[3vmin] py-[1.8vmin] text-[6vmin] leading-none font-extrabold ${
              i === 0 ? "ar-shine bg-court-orange text-white" : i < 3 ? "bg-white text-navy" : "bg-white/10 text-white"
            }`}
            style={{ animationDelay: `${(top.length - i) * 110}ms` }}
          >
            <span className="w-[7vmin] tabular-nums">{i + 1}.</span>
            <span className="min-w-0 flex-1 truncate">{r.nickname}</span>
            <span className="tabular-nums">{r.points}</span>
          </li>
        ))}
        {top.length === 0 && <p className="text-center text-[5vmin] text-white/60">Încă nimeni nu are puncte.</p>}
      </ol>
    </div>
  );
}

function CubePodium({ state }: { state: ScreenState }) {
  const [first, second, third] = state.top.filter((r) => r.points > 0);
  const step = (r: ScreenState["top"][number] | undefined, place: number, h: string, medal: string, delay: number) => (
    <div className="flex w-1/3 min-w-0 flex-col items-center justify-end">
      {r && (
        <div className="ar-drop flex w-full flex-col items-center" style={{ animationDelay: `${delay + 700}ms` }}>
          <p className="text-[11vmin] leading-none">{medal}</p>
          <p className="mt-[1vmin] w-full truncate text-center text-[6vmin] leading-tight font-extrabold">{r.nickname}</p>
          <p className="text-[3.6vmin] font-bold text-white/60 tabular-nums">{r.points} p</p>
        </div>
      )}
      <div
        className={`ar-podium mt-[1.5vmin] flex w-full items-start justify-center rounded-t-[3vmin] pt-[2vmin] text-[10vmin] font-extrabold ${h} ${
          place === 1 ? "bg-court-orange text-white" : "bg-white text-navy"
        }`}
        style={{ animationDelay: `${delay}ms` } as CSSProperties}
      >
        {place}
      </div>
    </div>
  );
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <Confetti />
      <h1 className="ar-zoom-in text-center text-[9vmin] leading-none font-extrabold tracking-wide uppercase">
        <span className="ar-gradient-text">Câștigătorii!</span>
      </h1>
      <div className="mt-auto flex w-full items-end gap-[2vmin]">
        {step(second, 2, "h-[22vh]", "🥈", 400)}
        {step(first, 1, "h-[32vh]", "🥇", 800)}
        {step(third, 3, "h-[14vh]", "🥉", 0)}
      </div>
      <p className="ar-fade mt-[2vmin] text-center text-[4vmin] leading-tight font-bold" style={{ animationDelay: "2s" }}>
        Ai câștigat? Arată codul de pe telefon la standul de premii.
      </p>
    </div>
  );
}
