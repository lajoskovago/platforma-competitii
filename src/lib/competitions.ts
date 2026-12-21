import { supabaseUrl } from "@/lib/supabase/url";

/** Custom championships (outside organisers): schedule generation and shared helpers. */

export const STAGE_KIND_LABEL: Record<string, string> = {
  league: "Campionat (toți cu toți)",
  groups: "Grupe",
  knockout: "Eliminatorii (playoff)",
};

export const COMPETITION_STATUS_LABEL: Record<string, string> = {
  draft: "Ciornă (nu apare pe site)",
  published: "Publicată",
  finished: "Încheiată",
};

export const brandAssetUrl = (path: string | null | undefined) =>
  path ? `${supabaseUrl()}/storage/v1/object/public/brand-assets/${path}` : null;

export type Pairing = { round: number; home: string; away: string };

/**
 * Round-robin schedule (circle method): every team meets every other team once per leg;
 * in the second leg home and away are swapped. With an odd number of teams one team rests each round.
 */
export function roundRobin(teamIds: string[], legs = 1): Pairing[] {
  const teams: (string | null)[] = [...teamIds];
  if (teams.length < 2) return [];
  if (teams.length % 2) teams.push(null); // bye
  const n = teams.length;
  const rounds = n - 1;
  const out: Pairing[] = [];
  let order = [...teams];
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = order[i];
      const b = order[n - 1 - i];
      if (!a || !b) continue;
      // Berger tables: the fixed team alternates home/away each round; in the other pairs the
      // rotating side changes from round to round, which keeps home games balanced (±1)
      const swap = i === 0 ? r % 2 === 1 : i % 2 === 1;
      out.push({ round: r + 1, home: swap ? b : a, away: swap ? a : b });
    }
    // keep the first team fixed, rotate the others
    order = [order[0], order[n - 1], ...order.slice(1, n - 1)];
  }
  const all = [...out];
  for (let leg = 1; leg < legs; leg++) {
    for (const p of out) {
      const flip = leg % 2 === 1;
      all.push({ round: p.round + rounds * leg, home: flip ? p.away : p.home, away: flip ? p.home : p.away });
    }
  }
  return all;
}

/** Date + time ("2027-01-15", "19:00") in Bucharest as an ISO timestamp. */
const bucharestParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Bucharest",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Wall-clock time in Bucharest of a moment, as if it were UTC (ms). */
function bucharestWall(ms: number) {
  const p = Object.fromEntries(bucharestParts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
}

/** Date + time ("2027-01-15", "19:00") in Bucharest as an ISO timestamp; independent of the server's time zone. */
export function bucharestIso(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, h, mi);
  // the offset (EET +2 / EEST +3) is what the wall clock adds; re-check once for the DST switch
  let utc = wanted - (bucharestWall(wanted) - wanted);
  utc = wanted - (bucharestWall(utc) - utc);
  return new Date(utc).toISOString();
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
