"use client";

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { ArenaDist, ArenaQuestion } from "../answer-style";

export type ScreenState = {
  status: "lobby" | "question" | "reveal" | "leaderboard" | "ended";
  version: number;
  title: string;
  club: string;
  clubLogo: string | null;
  /** club colours (#rrggbb) and whether its page uses the Sport style; null = FiveCourt's */
  clubColor?: string | null;
  clubAccent?: string | null;
  clubSport?: boolean;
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

const RING_R = 54;
const RING_LEN = 2 * Math.PI * RING_R;

export function Countdown({
  total,
  left,
  size = "h-[17vh] w-[17vh]",
  numberSize = "text-[7vh]",
}: {
  total: number;
  left: number | null;
  size?: string;
  numberSize?: string;
}) {
  // the ring starts where the question is now (the screen may join mid-question) and empties by itself
  const [start] = useState(() => (left == null ? total : left));
  const hurry = left != null && left <= 5;
  return (
    <div className={`ar-countdown relative shrink-0 ${size} ${hurry ? "ar-hurry" : ""}`}>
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
      <span className={`absolute inset-0 flex items-center justify-center font-extrabold tabular-nums ${numberSize} ${hurry ? "text-red-600" : ""}`}>
        {left ?? total}
      </span>
    </div>
  );
}

/** Counts up to the right number (number questions). */
export function CountUp({ to }: { to: number }) {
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

export const CONFETTI = ["#FF5E1A", "#0A1628", "#F59E0B", "#10B981", "#3B82F6", "#E11D48"];

/** Falling confetti (podium). */
export function Confetti({ count = 70 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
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
    </>
  );
}

export type Layout = "wide" | "cube";

function subscribe(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}

/**
 * Which layout the screen uses: ?mod=cub (the cube hanging over the court: almost square, seen from far away)
 * or ?mod=lat (a wide screen / projector). Without it, an almost square window gets the cube layout.
 */
export function useLayout(): Layout {
  return useSyncExternalStore(
    subscribe,
    () => {
      const mod = new URLSearchParams(window.location.search).get("mod");
      if (mod === "cub") return "cube";
      if (mod === "lat") return "wide";
      return window.innerWidth / Math.max(1, window.innerHeight) < 1.5 ? "cube" : "wide";
    },
    () => "wide",
  );
}

/**
 * The club's brand on the screen: overriding Tailwind's navy / court-orange variables re-colours
 * every badge, bar and gradient inside. A light club colour can't be the dark ink, so it stays navy then.
 */
export function brandVars(state: Pick<ScreenState, "clubColor" | "clubAccent"> | null): CSSProperties {
  const hex = (v: string | null | undefined) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null);
  const dark = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18;
  };
  const ink = hex(state?.clubColor);
  const hot = hex(state?.clubAccent);
  return {
    ...(ink && dark(ink) ? { "--color-navy": ink } : {}),
    ...(hot ? { "--color-court-orange": hot } : {}),
  } as CSSProperties;
}
