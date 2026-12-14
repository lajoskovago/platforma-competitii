/**
 * Digital scoresheet: types and the rules computed from the list of actions
 * (FIBA 2026, see the "FIBA 2026 fouls" notes: DI/FL replace U, technical cat. 1/2).
 * Pure functions, used by the scorer screen, the action list and the server.
 */

export type Side = "home" | "away";

export type Sheet = {
  id: string;
  game_id: string | null;
  is_practice: boolean;
  home_name: string;
  away_name: string;
  home_coach: string | null;
  home_assistant: string | null;
  away_coach: string | null;
  away_assistant: string | null;
  period: number;
  period_minutes: number;
  status: string;
  ended_at: string | null;
  /** doctor present at the game (PDF only) */
  doctor_name?: string | null;
  doctor_stamp?: string | null;
};

export type SheetPlayer = {
  id: string;
  side: string;
  jersey_number: string;
  name: string;
  player_id: string | null;
  is_captain: boolean;
  is_starter: boolean;
  entered_period: number | null;
};

export type SheetEvent = {
  id: string;
  sheet_id: string;
  period: number;
  side: string;
  sheet_player_id: string | null;
  kind: string;
  points: number | null;
  foul: string | null;
  free_throws: number | null;
  minute: number | null;
  at: string;
};

export const PLAYER_FOULS = [
  { code: "P", label: "Personală" },
  { code: "DI", label: "Disruptivă" },
  { code: "FL", label: "Flagrantă" },
  { code: "T1", label: "Tehnică cat. 1" },
  { code: "T2", label: "Tehnică cat. 2" },
  { code: "D", label: "Descalificare" },
] as const;

export const COACH_FOULS = [
  { code: "C", label: "Tehnică antrenor" },
  { code: "B", label: "Tehnică bancă" },
  { code: "BD", label: "Descalificare bancă" },
] as const;

export const FOUL_LABEL: Record<string, string> = Object.fromEntries(
  [...PLAYER_FOULS, ...COACH_FOULS].map((f) => [f.code, f.label]),
);

/** Fouls that count toward a game disqualification (circled on the paper sheet). */
const GD_FOULS = new Set(["T1", "FL"]);

export const SIDES: Side[] = ["home", "away"];

export function periodLabel(n: number) {
  return n <= 4 ? `Sfertul ${n}` : `Prelungirea ${n - 4}`;
}
export function periodShort(n: number) {
  return n <= 4 ? `S${n}` : `P${n - 4}`;
}

export function sortEvents<T extends { at: string; id: string }>(events: T[]) {
  return [...events].sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

export function sortPlayers<T extends { jersey_number: string }>(players: T[]) {
  const key = (n: string) => (n === "00" ? -1 : Number(n));
  return [...players].sort((a, b) => key(a.jersey_number) - key(b.jersey_number));
}

export function shortPlayerName(name: string) {
  // stored as "Last First"; show "Last F."
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[1].charAt(0)}.`;
}

export type PlayerLine = { points: number; fouls: string[]; out: string | null };

/** Time-out allowance of the window a period belongs to (FIBA). */
export function timeoutWindow(period: number) {
  if (period <= 2) return { key: "h1", label: "prima repriză", limit: 2, periods: [1, 2] };
  if (period <= 4) return { key: "h2", label: "a doua repriză", limit: 3, periods: [3, 4] };
  return { key: `ot${period}`, label: periodLabel(period).toLowerCase(), limit: 1, periods: [period] };
}

export function derive(events: SheetEvent[], players: SheetPlayer[], period: number) {
  const score = { home: 0, away: 0 };
  const byPeriod = new Map<number, { home: number; away: number }>();
  const line = new Map<string, PlayerLine>(players.map((p) => [p.id, { points: 0, fouls: [], out: null }]));
  const coach = { home: [] as string[], away: [] as string[] };
  const running = new Map<string, { home: number; away: number }>();

  for (const e of sortEvents(events)) {
    const side = e.side as Side;
    if (e.kind === "score" && e.points) {
      score[side] += e.points;
      const pp = byPeriod.get(e.period) ?? { home: 0, away: 0 };
      pp[side] += e.points;
      byPeriod.set(e.period, pp);
      const l = e.sheet_player_id ? line.get(e.sheet_player_id) : undefined;
      if (l) l.points += e.points;
    } else if (e.kind === "foul" && e.foul && e.sheet_player_id) {
      line.get(e.sheet_player_id)?.fouls.push(e.foul);
    } else if (e.kind === "coach_foul" && e.foul) {
      coach[side].push(e.foul);
    }
    running.set(e.id, { ...score });
  }

  for (const l of line.values()) {
    const gd = l.fouls.filter((f) => GD_FOULS.has(f)).length;
    if (l.fouls.includes("D")) l.out = "Descalificat";
    else if (gd >= 2) l.out = "Descalificat (2 T1/FL)";
    else if (l.fouls.length >= 5) l.out = "5 greșeli";
  }

  const coachOut = (f: string[]) => {
    const c = f.filter((x) => x === "C").length;
    const all = f.length;
    // 2 C, or 3 technicals in all (B / BD with at most one C)
    return c >= 2 || all >= 3 ? "Antrenor descalificat" : null;
  };

  // team fouls: every player foul; extra periods count as the 4th quarter
  const teamFouls = (side: Side, p: number) =>
    events.filter((e) => e.kind === "foul" && e.side === side && (p <= 4 ? e.period === p : e.period >= 4)).length;

  const timeouts = (side: Side, p: number) => {
    const w = timeoutWindow(p);
    const used = events.filter((e) => e.kind === "timeout" && e.side === side && w.periods.includes(e.period)).length;
    return { used, limit: w.limit, label: w.label };
  };

  return {
    score,
    byPeriod,
    line,
    coach: { home: { fouls: coach.home, out: coachOut(coach.home) }, away: { fouls: coach.away, out: coachOut(coach.away) } },
    running,
    teamFouls: { home: teamFouls("home", period), away: teamFouls("away", period) },
    timeouts: { home: timeouts("home", period), away: timeouts("away", period) },
  };
}

export function describeEvent(e: SheetEvent, playersById: Map<string, SheetPlayer>, sheet: Pick<Sheet, "home_name" | "away_name">) {
  const team = e.side === "home" ? sheet.home_name : sheet.away_name;
  const p = e.sheet_player_id ? playersById.get(e.sheet_player_id) : undefined;
  const who = p ? `#${p.jersey_number} ${shortPlayerName(p.name)}` : "";
  const ft = e.free_throws ? ` · ${e.free_throws} AL` : "";
  switch (e.kind) {
    case "score":
      return { title: `+${e.points} ${who}`, team };
    case "foul":
      return { title: `Greșeală ${e.foul} ${who}${ft}`, team };
    case "coach_foul":
      return { title: `Greșeală ${e.foul} antrenor${ft}`, team };
    case "timeout":
      return { title: `Time-out${e.minute ? ` · minutul ${e.minute}` : ""}`, team };
    default:
      return { title: e.kind, team };
  }
}

/** Ids generated on the device (works also where crypto.randomUUID is missing: plain http). */
export function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Minutes of a period: quarters as set for the game, overtimes 5 minutes (FIBA). */
export function periodMinutes(period: number, quarterMinutes: number) {
  return period <= 4 ? quarterMinutes : 5;
}
