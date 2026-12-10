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
