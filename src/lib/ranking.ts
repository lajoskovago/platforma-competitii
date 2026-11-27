/**
 * Final placings of a group and comparison of teams from different groups.
 * Rules (agreed for 2026–2027, see "Regulament Turneul 2"):
 * - 2 points a win, 1 a loss, 0 a forfeit; a forfeit counts 20–0 in the scores.
 * - Groups with finals (4 teams): the final and the 3rd place game decide places 1–4.
 * - Otherwise by points; ties: games between the tied teams (points, difference, scored),
 *   then difference and scored in all group games, then lots (flagged, the admin decides).
 * - Same place in different groups: win rate, then difference per game, then scored per game.
 */

export type RankGame = {
  home_team_id: string | null;
  away_team_id: string | null;
  home_label: string | null;
  away_label: string | null;
  label: string | null;
  status: "scheduled" | "played" | "forfeit_home" | "forfeit_away";
  home_score: number | null;
  away_score: number | null;
};

export type TeamStats = {
  teamId: string;
  played: number;
  won: number;
  lost: number;
  pointsFor: number;
  pointsAgainst: number;
  /** ranking points: 2 a win, 1 a loss, 0 a forfeit */
  points: number;
};

export type Placing = TeamStats & {
  place: number;
  /** still tied after every criterion: drawn by lots, the admin should check */
  tiedByLots: boolean;
};

export type GroupRanking = {
  placings: Placing[];
  /** every game has a result (and there is at least one game) */
  complete: boolean;
  /** places come from the final and the 3rd place game */
  byFinals: boolean;
};

const FORFEIT_SCORE = 20;

/** Result of a finished game from the home team's side, or null when not finished / teams missing. */
function outcome(g: RankGame) {
  if (g.status === "scheduled" || !g.home_team_id || !g.away_team_id) return null;
  if (g.status === "forfeit_home") return { home: 0, away: FORFEIT_SCORE, homeWon: false, forfeit: "home" as const };
  if (g.status === "forfeit_away") return { home: FORFEIT_SCORE, away: 0, homeWon: true, forfeit: "away" as const };
  if (g.home_score == null || g.away_score == null || g.home_score === g.away_score) return null;
  return { home: g.home_score, away: g.away_score, homeWon: g.home_score > g.away_score, forfeit: null };
}

function stats(teamIds: string[], games: RankGame[], among?: Set<string>): Map<string, TeamStats> {
  const m = new Map<string, TeamStats>(
    teamIds.map((id) => [id, { teamId: id, played: 0, won: 0, lost: 0, pointsFor: 0, pointsAgainst: 0, points: 0 }]),
  );
  for (const g of games) {
    const o = outcome(g);
    if (!o) continue;
    if (among && !(among.has(g.home_team_id!) && among.has(g.away_team_id!))) continue;
    const h = m.get(g.home_team_id!);
    const a = m.get(g.away_team_id!);
    for (const [s, mine, theirs, won, noShow] of [
      [h, o.home, o.away, o.homeWon, o.forfeit === "home"],
      [a, o.away, o.home, !o.homeWon, o.forfeit === "away"],
    ] as const) {
      if (!s) continue;
      s.played++;
      s.pointsFor += mine;
      s.pointsAgainst += theirs;
      if (won) {
        s.won++;
        s.points += 2;
      } else {
        s.lost++;
        s.points += noShow ? 0 : 1;
      }
    }
  }
  return m;
}

const diff = (s: TeamStats) => s.pointsFor - s.pointsAgainst;

const FINAL_RE = /^c\S*tig\S*\s+(sf|semifinala\s*)\s*[12]$/i;
const THIRD_RE = /^\S?nvins\S*\s+(sf|semifinala\s*)\s*[12]$/i;

/** The final and the 3rd place game of a semifinals + finals group (placeholder labels stay after filling). */
function findFinals(games: RankGame[]) {
  const isFinal = (g: RankGame) =>
    FINAL_RE.test((g.home_label ?? "").trim()) || /^finala\s+mare/i.test((g.label ?? "").trim());
  const isThird = (g: RankGame) =>
    THIRD_RE.test((g.home_label ?? "").trim()) || /^finala\s+mic/i.test((g.label ?? "").trim());
  return { final: games.find(isFinal), third: games.find(isThird) };
}

/** Orders a set of teams level on points by the games between them, then overall, then lots. */
function breakTie(ids: string[], games: RankGame[], all: Map<string, TeamStats>): { id: string; lots: boolean }[] {
  const h2h = stats(ids, games, new Set(ids));
  const key = (id: string) => {
    const s = h2h.get(id)!;
    const o = all.get(id)!;
    return [s.points, diff(s), s.pointsFor, diff(o), o.pointsFor];
  };
  const cmp = (a: string, b: string) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
    return 0;
  };
  const sorted = [...ids].sort(cmp);
  return sorted.map((id, i) => ({
    id,
    lots: (i > 0 && cmp(sorted[i - 1], id) === 0) || (i < sorted.length - 1 && cmp(id, sorted[i + 1]) === 0),
  }));
}

export function rankGroup(teamIds: string[], games: RankGame[], teamName?: (id: string) => string): GroupRanking {
  const all = stats(teamIds, games);
  const complete = games.length > 0 && games.every((g) => outcome(g) !== null);
  const byName = (a: string, b: string) => (teamName ? teamName(a).localeCompare(teamName(b), "ro") : 0);

  // groups of 4 with semifinals: the finals decide
  const { final, third } = findFinals(games);
  if (teamIds.length === 4 && final && third) {
    const order: string[] = [];
    for (const g of [final, third]) {
      const o = outcome(g);
      if (o) order.push(...(o.homeWon ? [g.home_team_id!, g.away_team_id!] : [g.away_team_id!, g.home_team_id!]));
    }
    if (order.length === 4) {
      return {
        placings: order.map((id, i) => ({ ...all.get(id)!, place: i + 1, tiedByLots: false })),
        complete,
        byFinals: true,
      };
    }
    // finals not played yet: provisional order by points below
  }

  // by points, ties broken by the games between the tied teams
  const byPoints = new Map<number, string[]>();
  for (const id of [...teamIds].sort(byName)) {
    const p = all.get(id)!.points;
    byPoints.set(p, [...(byPoints.get(p) ?? []), id]);
  }
  const placings: Placing[] = [];
  for (const p of [...byPoints.keys()].sort((a, b) => b - a)) {
    const ids = byPoints.get(p)!;
    const ordered = ids.length === 1 ? [{ id: ids[0], lots: false }] : breakTie(ids, games, all);
    for (const { id, lots } of ordered) {
      placings.push({ ...all.get(id)!, place: placings.length + 1, tiedByLots: lots && complete });
    }
  }
  return { placings, complete, byFinals: false };
}

/** Sort key for teams on the same place in different groups (best first). */
export function compareAcrossGroups(a: TeamStats, b: TeamStats) {
  const per = (s: TeamStats, v: number) => (s.played ? v / s.played : 0);
  return (
    per(b, b.won) - per(a, a.won) ||
    per(b, diff(b)) - per(a, diff(a)) ||
    per(b, b.pointsFor) - per(a, a.pointsFor)
  );
}
