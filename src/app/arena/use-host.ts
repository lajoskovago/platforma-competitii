"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ArenaDist, ArenaQuestion } from "./answer-style";

export type HostState = {
  status: "lobby" | "question" | "reveal" | "leaderboard" | "ended";
  version: number;
  pin: string;
  joinUrl: string;
  title: string;
  club: string;
  clubLogo: string | null;
  index: number;
  total: number;
  question: ArenaQuestion | null;
  remainingMs: number | null;
  answered: number;
  players: { id: string; nickname: string }[];
  dist: ArenaDist | null;
  top: { id: string; nickname: string; points: number; prize_code: string | null }[];
};

export type HostAction = "start" | "reveal" | "leaderboard" | "next" | "end" | "kick";

/** Polls the session for the arena screen / the remote and sends the host's steps. */
export function useHost(sessionId: string, every = 1000) {
  const [state, setState] = useState<HostState | null>(null);
  const [error, setError] = useState("");
  const deadline = useRef<number | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/arena/host?s=${sessionId}`, { cache: "no-store" }).catch(() => null);
    if (!res) return setError("Fără internet… reîncercăm.");
    if (!res.ok) return setError(res.status === 403 ? "Nu aveți acces la această sesiune (sunteți logat?)." : "Reîncercăm…");
    setError("");
    const s = (await res.json()) as HostState;
    deadline.current = s.remainingMs == null ? null : Date.now() + s.remainingMs;
    setState(s);
  }, [sessionId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first read right away, then on a timer
    void load();
    const t = setInterval(load, every);
    return () => clearInterval(t);
  }, [load, every]);

  const act = useCallback(
    async (action: HostAction, extra: { player?: string; v?: number } = {}) => {
      if (busy.current) return;
      busy.current = true;
      await fetch("/api/arena/host", { method: "POST", body: JSON.stringify({ s: sessionId, action, ...extra }) }).catch(() => null);
      busy.current = false;
      await load();
    },
    [sessionId, load],
  );

  return { state, error, deadline, act };
}

/** Seconds left of the current question, ticking locally between polls. */
export function useSecondsLeft(deadline: React.RefObject<number | null>) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const t = setInterval(() => {
      setLeft(deadline.current == null ? null : Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    }, 200);
    return () => clearInterval(t);
  }, [deadline]);
  return left;
}

export const NEXT_LABEL: Record<HostState["status"], string> = {
  lobby: "Începe jocul",
  question: "Arată răspunsul",
  reveal: "Clasament",
  leaderboard: "Următoarea întrebare",
  ended: "Joc încheiat",
};

/** The host's main step from the current state. */
export function nextAction(s: HostState): HostAction | null {
  switch (s.status) {
    case "lobby":
      return "start";
    case "question":
      return "reveal";
    case "reveal":
      return "leaderboard";
    case "leaderboard":
      return "next";
    default:
      return null;
  }
}
