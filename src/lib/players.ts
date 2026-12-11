import type { Tone } from "@/lib/format";

/** Medical clearance: a "valid until" date. Expired or missing is only a warning. */
export const MEDICAL_SOON_DAYS = 30;

export function medicalStatus(validUntil: string | null, on: Date = new Date()): { tone: Tone; label: string; ok: boolean } {
  if (!validUntil) return { tone: "amber", label: "Fără viză medicală", ok: false };
  const day = on.toISOString().slice(0, 10);
  const shown = formatDay(validUntil);
  if (validUntil < day) return { tone: "red", label: `Viza medicală a expirat (${shown})`, ok: false };
  const soon = new Date(on.getTime() + MEDICAL_SOON_DAYS * 86_400_000).toISOString().slice(0, 10);
  if (validUntil <= soon) return { tone: "amber", label: `Viza medicală expiră la ${shown}`, ok: true };
  return { tone: "green", label: `Viză medicală până la ${shown}`, ok: true };
}

/** FRB licence: an uploaded document and its season visa "valid until" date. Missing or expired = warning only. */
export function frbLicenceStatus(
  p: { frb_licence_file: string | null; frb_licence_valid_until: string | null },
  on: Date = new Date(),
): { tone: Tone; label: string; ok: boolean } {
  if (!p.frb_licence_file) return { tone: "amber", label: "Fără legitimație FRB încărcată", ok: false };
  if (!p.frb_licence_valid_until) return { tone: "amber", label: "Legitimație FRB fără dată de valabilitate", ok: false };
  const shown = formatDay(p.frb_licence_valid_until);
  if (p.frb_licence_valid_until < on.toISOString().slice(0, 10)) {
    return { tone: "red", label: `Legitimația FRB a expirat (${shown})`, ok: false };
  }
  return { tone: "green", label: `Legitimație FRB până la ${shown}`, ok: true };
}

/** "2014-03-02" -> "02.03.2014" */
export function formatDay(isoDay: string) {
  const [y, m, d] = isoDay.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
}

/** Public form of a player's name: "A. Popescu" (players are minors). */
export function shortName(p: { first_name: string; last_name: string }) {
  return `${p.first_name.trim().charAt(0).toUpperCase()}. ${p.last_name}`;
}

export function fullName(p: { first_name: string; last_name: string }) {
  return `${p.last_name} ${p.first_name}`;
}

/** Jersey numbers allowed on a scoresheet: 0–99 and 00. */
export const JERSEY_RE = /^(00|[0-9]|[1-9][0-9])$/;

export const MAX_ROSTER = 12;

export function sortByJersey<T extends { jersey_number: string | null }>(rows: T[]) {
  const key = (n: string | null) => (n == null ? 1000 : n === "00" ? -1 : Number(n));
  return [...rows].sort((a, b) => key(a.jersey_number) - key(b.jersey_number));
}

export type RosterRow = { player_id: string; jersey_number: string; is_captain: boolean; is_starter: boolean };

/**
 * Read a roster form (RosterEditor): picked players, numbers, captain, starters.
 * Checks max 12, numbers present and unique, a captain; returns the rows or an error.
 */
export function parseRosterForm(fd: FormData): { rows: RosterRow[]; starters: number } | { error: string } {
  const val = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" ? v.trim() : "";
  };
  const picked = [...new Set(fd.getAll("pick").map(String))];
  const captain = val("captain");
  const starters = new Set(fd.getAll("starter").map(String).filter((id) => picked.includes(id)));
  if (picked.length > MAX_ROSTER) return { error: `Cel mult ${MAX_ROSTER} jucători pe listă (ați ales ${picked.length}).` };
  if (starters.size > 5) return { error: "Cel mult 5 jucători de start." };
  const rows = picked.map((id) => ({
    player_id: id,
    jersey_number: val(`nr__${id}`),
    is_captain: id === captain,
    is_starter: starters.has(id),
  }));
  const missing = rows.filter((r) => !JERSEY_RE.test(r.jersey_number)).length;
  if (missing) return { error: `Completați numărul de tricou (0–99 sau 00) pentru toți jucătorii aleși (${missing} lipsă).` };
  const seen = new Map<string, number>();
  for (const r of rows) seen.set(r.jersey_number, (seen.get(r.jersey_number) ?? 0) + 1);
  const dup = [...seen].filter(([, n]) => n > 1).map(([nr]) => nr);
  if (dup.length) return { error: `Același număr la mai mulți jucători: ${dup.join(", ")}.` };
  if (picked.length && !rows.some((r) => r.is_captain)) return { error: "Alegeți căpitanul echipei." };
  return { rows, starters: starters.size };
}
