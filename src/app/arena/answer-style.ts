/** Colours and shapes of the answer buttons, the same on the arena screen and the phones (shape + colour, not colour alone). */
export const ANSWER_STYLES = [
  { bg: "bg-red-600", text: "text-white", shape: "▲", name: "roșu" },
  { bg: "bg-blue-600", text: "text-white", shape: "◆", name: "albastru" },
  { bg: "bg-amber-400", text: "text-navy", shape: "●", name: "galben" },
  { bg: "bg-emerald-600", text: "text-white", shape: "■", name: "verde" },
  { bg: "bg-violet-600", text: "text-white", shape: "★", name: "mov" },
  { bg: "bg-slate-700", text: "text-white", shape: "✚", name: "gri" },
] as const;

export const answerStyle = (i: number) => ANSWER_STYLES[i % ANSWER_STYLES.length];

export type ArenaQuestion = {
  id: string;
  kind: "choice" | "truefalse" | "number" | "order" | "poll";
  prompt: string;
  image: string | null;
  options: { i: number; text: string }[];
  multi: boolean;
  timeLimit: number;
  correct?: number[];
  numberAnswer?: number | null;
  tolerance?: number | null;
  rightOrder?: number[] | null;
};

export type ArenaDist = { counts: number[]; answered: number; right: number; closest: { nickname: string; value: number } | null };
