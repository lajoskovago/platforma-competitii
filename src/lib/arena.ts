import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { supabaseUrl } from "@/lib/supabase/url";

/** Arena (live quiz in the gym): scoring, session state for the phones, the screen and the remote. */

export type QuestionKind = "choice" | "truefalse" | "number" | "order" | "poll";
export type SessionStatus = "lobby" | "question" | "reveal" | "leaderboard" | "ended";

export const KIND_LABELS: Record<QuestionKind, string> = {
  choice: "Alegere (o variantă sau mai multe corecte)",
  truefalse: "Adevărat / Fals",
  number: "Ghicește numărul (cel mai aproape câștigă)",
  order: "Pune în ordine",
  poll: "Sondaj (fără răspuns corect)",
};

export type Question = {
  id: string;
  position: number;
  kind: QuestionKind;
  prompt: string;
  image_path: string | null;
  options: string[];
  correct: number[];
  number_answer: number | null;
  number_tolerance: number | null;
  time_limit: number;
  points: number;
};

/** Grace for network delay after the countdown ends, in ms. */
const GRACE_MS = 1500;

export const arenaImageUrl = (path: string | null | undefined) =>
  path ? `${supabaseUrl()}/storage/v1/object/public/arena-images/${path}` : null;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(24).toString("base64url");

/** 6-digit PIN, unique among the sessions that are still open. */
export async function newPin() {
  const admin = createSupabaseAdmin();
  for (let i = 0; i < 20; i++) {
    const pin = String(randomInt(100000, 1000000));
    const { count } = await admin.from("arena_sessions").select("id", { count: "exact", head: true }).eq("pin", pin).neq("status", "ended");
    if (!count) return pin;
  }
  throw new Error("no free PIN");
}

const PRIZE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newPrizeCode = () => Array.from({ length: 5 }, () => PRIZE_CHARS[randomInt(PRIZE_CHARS.length)]).join("");

// ---------------------------------------------------------------------------- nicknames

const BAD = [
  "pula", "pizda", "muie", "fut", "futu", "fute", "cacat", "curva", "curv", "coaie", "pizd", "sugi", "sug",
  "bulangiu", "poponar", "tigan", "jidan", "handicapat", "retardat", "dracu", "mortii", "mortii",
  "fuck", "shit", "bitch", "dick", "cock", "pussy", "nigg", "nazi", "hitler", "cunt", "whore", "slut", "porn",
];
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

export function checkNickname(raw: string): { nickname: string } | { error: string } {
  const nickname = raw.replace(/\s+/g, " ").trim();
  if (nickname.length < 2 || nickname.length > 20) return { error: "Porecla trebuie să aibă între 2 și 20 de caractere." };
  if (!/^[\p{L}\p{N} ._\-!]+$/u.test(nickname)) return { error: "Folosiți doar litere, cifre, spațiu, punct sau cratimă." };
  const flat = nickname
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[013457@$]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z]/g, "");
  if (BAD.some((w) => flat.includes(w))) return { error: "Alegeți altă poreclă." };
  return { nickname };
}

// ---------------------------------------------------------------------------- scoring

export type AnswerValue = { choices?: number[]; number?: number; order?: number[] };

/** Points and correctness of one answer. `ms`: time taken since the question started. */
export function scoreAnswer(q: Question, a: AnswerValue, ms: number): { correct: boolean | null; points: number } {
  const limit = q.time_limit * 1000;
  const speed = 1 - 0.5 * Math.min(1, Math.max(0, ms / limit)); // 100% if instant, 50% at the last second
  switch (q.kind) {
    case "poll":
      return { correct: null, points: 0 };
    case "choice":
    case "truefalse": {
      const picked = [...new Set(a.choices ?? [])].sort();
      const right = [...q.correct].sort();
      const ok = picked.length === right.length && picked.every((v, i) => v === right[i]);
      return { correct: ok, points: ok ? Math.round(q.points * speed) : 0 };
    }
    case "order": {
      const order = a.order ?? [];
      if (order.length !== q.options.length) return { correct: false, points: 0 };
      const placed = order.filter((v, i) => v === i).length;
      const ok = placed === q.options.length;
      return { correct: ok, points: Math.round(q.points * speed * (placed / q.options.length)) };
    }
    case "number": {
      if (typeof a.number !== "number" || !Number.isFinite(a.number) || q.number_answer == null) return { correct: false, points: 0 };
      const diff = Math.abs(a.number - Number(q.number_answer));
      if (diff === 0) return { correct: true, points: q.points };
      const tol = Number(q.number_tolerance ?? 0);
      if (tol > 0 && diff <= tol) return { correct: true, points: Math.round(q.points * (1 - diff / tol) * 0.9) };
      return { correct: false, points: 0 };
    }
  }
}

/** Validate an answer's shape against the question; null when it does not fit. */
export function cleanAnswer(q: Question, raw: unknown): AnswerValue | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const n = q.options.length;
  const ints = (v: unknown) => (Array.isArray(v) && v.every((x) => Number.isInteger(x) && x >= 0 && x < n) ? (v as number[]) : null);
  switch (q.kind) {
    case "choice":
    case "truefalse":
    case "poll": {
      const c = ints(r.choices);
      return c && c.length >= 1 && c.length <= n ? { choices: [...new Set(c)] } : null;
    }
    case "order": {
      const o = ints(r.order);
      return o && o.length === n && new Set(o).size === n ? { order: o } : null;
    }
    case "number":
      return typeof r.number === "number" && Number.isFinite(r.number) && Math.abs(r.number) < 1e12 ? { number: r.number } : null;
  }
}

/** Phones get 'order' options shuffled the same way for everyone (stable per question). */
export function shuffledOrder(q: Pick<Question, "id" | "options">) {
  const idx = q.options.map((_, i) => i);
  let seed = 0;
  for (const ch of q.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = idx.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = seed % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  // never show it already solved
  if (idx.length > 1 && idx.every((v, i) => v === i)) idx.push(idx.shift()!);
  return idx;
}

// ---------------------------------------------------------------------------- state

type Session = {
  id: string;
  quiz_id: string;
  club_id: string;
  pin: string;
  status: SessionStatus;
  current_index: number;
  question_started_at: string | null;
  version: number;
};

type Snapshot = {
  session: Session;
  quizTitle: string;
  clubName: string;
  clubLogo: string | null;
  /** the club page's colours and style, so the screen wears the club's brand */
  clubColor: string | null;
  clubAccent: string | null;
  clubSport: boolean;
  questions: Question[];
  players: { id: string; nickname: string; kicked: boolean; prize_code: string | null }[];
  /** answers to the current question */
  current: { player_id: string; answer: AnswerValue; correct: boolean | null; points: number; ms: number }[];
  /** total points per player (all questions) */
  totals: Map<string, number>;
};

const cache = new Map<string, { at: number; snap: Snapshot }>();
const TTL_MS = 700;

export function forgetSnapshot(sessionId: string) {
  cache.delete(sessionId);
}

/** Everything about a session, read at most every 0.7 s however many phones ask (one server instance). */
export async function loadSnapshot(sessionId: string): Promise<Snapshot | null> {
  const hit = cache.get(sessionId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.snap;
  const admin = createSupabaseAdmin();
  const { data: s } = await admin
    .from("arena_sessions")
    .select("id, quiz_id, club_id, pin, status, current_index, question_started_at, version, quiz:arena_quizzes(title), club:clubs(name, logo_path, color_primary, color_accent, page_style)")
    .eq("id", sessionId)
    .maybeSingle();
  if (!s) return null;
  const [{ data: questions }, { data: players }, { data: answers }] = await Promise.all([
    admin.from("arena_questions").select("*").eq("quiz_id", s.quiz_id).order("position").order("created_at"),
    admin.from("arena_players").select("id, nickname, kicked, prize_code").eq("session_id", s.id).order("joined_at"),
    admin.from("arena_answers").select("player_id, question_id, answer, correct, points, ms").eq("session_id", s.id),
  ]);
  const qs = (questions ?? []).map((q) => ({ ...q, kind: q.kind as QuestionKind, number_answer: q.number_answer == null ? null : Number(q.number_answer), number_tolerance: q.number_tolerance == null ? null : Number(q.number_tolerance) }));
  const currentQ = qs[s.current_index];
  const totals = new Map<string, number>();
  for (const a of answers ?? []) totals.set(a.player_id, (totals.get(a.player_id) ?? 0) + a.points);
  const snap: Snapshot = {
    session: { ...s, status: s.status as SessionStatus },
    quizTitle: s.quiz?.title ?? "",
    clubName: s.club?.name ?? "",
    clubLogo: s.club?.logo_path ? `${supabaseUrl()}/storage/v1/object/public/club-logos/${s.club.logo_path}` : null,
    clubColor: s.club?.color_primary ?? null,
    clubAccent: s.club?.color_accent ?? null,
    clubSport: s.club?.page_style === "sport",
    questions: qs,
    players: players ?? [],
    current: currentQ
      ? (answers ?? [])
          .filter((a) => a.question_id === currentQ.id)
          .map((a) => ({ player_id: a.player_id, answer: a.answer as AnswerValue, correct: a.correct, points: a.points, ms: a.ms }))
      : [],
    totals,
  };
  cache.set(sessionId, { at: Date.now(), snap });
  if (cache.size > 200) cache.delete(cache.keys().next().value!);
  return snap;
}

export function leaderboard(snap: Snapshot, limit = 10) {
  return snap.players
    .filter((p) => !p.kicked)
    .map((p) => ({ id: p.id, nickname: p.nickname, points: snap.totals.get(p.id) ?? 0, prize_code: p.prize_code }))
    .sort((a, b) => b.points - a.points || a.nickname.localeCompare(b.nickname, "ro"))
    .slice(0, limit);
}

/** Remaining ms of the current question (server clock), null when no question runs. */
export function remainingMs(snap: Snapshot, now = Date.now()) {
  const q = snap.questions[snap.session.current_index];
  if (snap.session.status !== "question" || !q || !snap.session.question_started_at) return null;
  return Math.max(0, new Date(snap.session.question_started_at).getTime() + q.time_limit * 1000 - now);
}

export function acceptsAnswers(snap: Snapshot, now = Date.now()) {
  const q = snap.questions[snap.session.current_index];
  if (snap.session.status !== "question" || !q || !snap.session.question_started_at) return false;
  return now <= new Date(snap.session.question_started_at).getTime() + q.time_limit * 1000 + GRACE_MS;
}

/**
 * Show the answer by itself once the time (plus the grace for late phones) is up, or everyone answered.
 * Called by every poll (screen, remote, phones), so the game moves on even when nobody presses anything;
 * the version check makes sure only the first caller changes the session.
 */
export async function advanceIfDone(snap: Snapshot): Promise<Snapshot> {
  const { status, version, id } = snap.session;
  if (status !== "question") return snap;
  const active = snap.players.filter((p) => !p.kicked).length;
  const everyone = active > 0 && snap.current.length >= active;
  if (!everyone && acceptsAnswers(snap)) return snap;
  await createSupabaseAdmin()
    .from("arena_sessions")
    .update({ status: "reveal", version: version + 1 })
    .eq("id", id)
    .eq("version", version)
    .eq("status", "question");
  forgetSnapshot(id);
  return (await loadSnapshot(id)) ?? snap;
}

/** What everybody may see of a question (no right answers while it runs). */
export function publicQuestion(q: Question, reveal: boolean) {
  const order = q.kind === "order" ? shuffledOrder(q) : null;
  return {
    id: q.id,
    kind: q.kind,
    prompt: q.prompt,
    image: arenaImageUrl(q.image_path),
    // for 'order' the phones see the options shuffled; the index in `order` maps back to the original
    options: order ? order.map((i) => ({ i, text: q.options[i] })) : q.options.map((text, i) => ({ i, text })),
    multi: q.kind === "choice" && q.correct.length > 1,
    timeLimit: q.time_limit,
    ...(reveal
      ? { correct: q.correct, numberAnswer: q.number_answer, tolerance: q.number_tolerance, rightOrder: q.kind === "order" ? q.options.map((_, i) => i) : null }
      : {}),
  };
}

/** How the room answered the current question (shown after the reveal). */
export function distribution(snap: Snapshot) {
  const q = snap.questions[snap.session.current_index];
  if (!q) return null;
  const counts = q.options.map(() => 0);
  let right = 0;
  let closest: { nickname: string; value: number } | null = null;
  const nick = new Map(snap.players.map((p) => [p.id, p.nickname]));
  for (const a of snap.current) {
    for (const c of a.answer.choices ?? []) if (c < counts.length) counts[c]++;
    if (a.correct) right++;
    if (q.kind === "number" && typeof a.answer.number === "number" && q.number_answer != null) {
      const d = Math.abs(a.answer.number - q.number_answer);
      if (!closest || d < Math.abs(closest.value - q.number_answer)) closest = { nickname: nick.get(a.player_id) ?? "", value: a.answer.number };
    }
  }
  return { counts, answered: snap.current.length, right, closest };
}
