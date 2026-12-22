"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ArenaQuestion } from "../../answer-style";
import { Stage } from "../[id]/screen";
import type { ScreenState } from "../screen-shared";

const PLAYERS = ["Andrei", "Mara", "Vlad23", "Ioana", "Fanul nr. 1", "Bogdan", "Ana-Maria", "Robert", "Kinga", "Tudor", "Lucas", "Sofia"].map(
  (nickname, i) => ({ id: `p${i}`, nickname }),
);
const TOP = [
  { id: "t1", nickname: "Ioana", points: 4120 },
  { id: "t2", nickname: "Vlad23", points: 3870 },
  { id: "t3", nickname: "Andrei", points: 3410 },
  { id: "t4", nickname: "Fanul nr. 1", points: 2950 },
  { id: "t5", nickname: "Mara", points: 2100 },
];
const CHOICE: ArenaQuestion = {
  id: "q1",
  kind: "choice",
  prompt: "Câte puncte valorează un coș marcat din afara semicercului?",
  image: null,
  options: [
    { i: 0, text: "1 punct" },
    { i: 1, text: "2 puncte" },
    { i: 2, text: "3 puncte" },
    { i: 3, text: "4 puncte" },
  ],
  multi: false,
  timeLimit: 20,
  correct: [2],
};
const NUMBER: ArenaQuestion = {
  id: "q2",
  kind: "number",
  prompt: "Câți spectatori sunt azi în sală?",
  image: null,
  options: [],
  multi: false,
  timeLimit: 20,
  numberAnswer: 2350,
};

const base: Omit<ScreenState, "status"> = {
  version: 1,
  title: "Quiz-ul fanilor · test ecran",
  club: "Clubul gazdă",
  clubLogo: "/brand/fivecourt-icon.png",
  index: 2,
  total: 10,
  question: null,
  remainingMs: null,
  answered: 0,
  playerCount: 0,
  players: [],
  dist: null,
  top: [],
};

/** The screens of a game, 8 seconds each, on a loop. */
const STEPS: ScreenState[] = [
  { ...base, status: "lobby", playerCount: 128, players: PLAYERS },
  { ...base, status: "question", question: CHOICE, playerCount: 128, answered: 87 },
  { ...base, status: "reveal", question: CHOICE, playerCount: 128, answered: 120, dist: { counts: [6, 21, 84, 9], answered: 120, right: 84, closest: null } },
  { ...base, status: "question", index: 3, question: NUMBER, playerCount: 128, answered: 64 },
  { ...base, status: "reveal", index: 3, question: NUMBER, playerCount: 128, answered: 118, dist: { counts: [], answered: 118, right: 9, closest: { nickname: "Kinga", value: 2400 } } },
  { ...base, status: "leaderboard", index: 3, playerCount: 128, top: TOP },
  { ...base, status: "ended", index: 9, playerCount: 128, top: TOP },
];
const STEP_MS = 8000;

function useSize() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("resize", cb);
      return () => window.removeEventListener("resize", cb);
    },
    () => `${window.innerWidth}×${window.innerHeight}`,
    () => "",
  );
}

export type DemoBrand = Pick<ScreenState, "club" | "clubLogo" | "clubColor" | "clubAccent" | "clubSport" | "title">;

export function Demo({ qrSvg, brand }: { qrSvg: string; brand?: DemoBrand | null }) {
  const [step, setStep] = useState(0);
  const [left, setLeft] = useState<number | null>(20);
  const size = useSize();
  useEffect(() => {
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => clearInterval(t);
  }, []);
  // a countdown that runs during the question screens
  useEffect(() => {
    if (STEPS[step].status !== "question") return;
    const start = Date.now();
    const t = setInterval(() => setLeft(Math.max(0, 20 - Math.floor((Date.now() - start) / 1000))), 250);
    return () => {
      clearInterval(t);
      setLeft(20);
    };
  }, [step]);

  return (
    <>
      <Stage key={step} state={brand ? { ...STEPS[step], ...brand } : STEPS[step]} error="" left={left} qrSvg={qrSvg} />
      <div className="pointer-events-none fixed top-2 left-1/2 z-50 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-navy shadow">
        TEST ECRAN{brand ? ` · ${brand.club}` : ""} · {size} · ecranul {step + 1}/{STEPS.length}
      </div>
    </>
  );
}
