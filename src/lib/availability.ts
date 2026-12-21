import "server-only";
import { GAME_BLOCK_MINUTES, bucharestToISO, isoToBucharest } from "@/lib/format";
import { addMinutes, hoursLabel, hoursOverlap } from "@/lib/hours";
import { createSupabaseServer } from "@/lib/supabase/server";

export type AvailabilityKind = "toti" | "masa" | "arbitri";
export type AvailabilityFilters = {
  /** period "YYYY-MM-DD" */
  de: string;
  pana: string;
  /** hours "HH:MM" (empty = whole day) */
  oraDe: string;
  oraPana: string;
  tip: AvailabilityKind;
  /** table officials only from this city (referees: the whole region) */
  oras: string;
  /** owner only; others: their own region (RLS) */
  regiune: string;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
export const MAX_DAYS = 31;

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

export function cleanAvailabilityFilters(sp: Record<string, string | undefined>, isMaster: boolean): AvailabilityFilters {
  const today = isoToBucharest(new Date().toISOString()).date;
  const de = sp.de && DATE.test(sp.de) ? sp.de : today;
  let pana = sp.pana && DATE.test(sp.pana) && sp.pana >= de ? sp.pana : de;
  const last = new Date(`${de}T12:00:00Z`);
  last.setUTCDate(last.getUTCDate() + MAX_DAYS - 1);
  if (pana > last.toISOString().slice(0, 10)) pana = last.toISOString().slice(0, 10);
  const oraDe = sp.ora_de && TIME.test(sp.ora_de) ? sp.ora_de : "";
  const oraPanaRaw = sp.ora_pana && TIME.test(sp.ora_pana) ? sp.ora_pana : "";
  const oraPana = oraDe && oraPanaRaw && oraPanaRaw <= oraDe ? "" : oraPanaRaw;
  const tip = sp.tip === "masa" || sp.tip === "arbitri" ? sp.tip : "toti";
  return { de, pana, oraDe, oraPana, tip, oras: sp.oras ?? "", regiune: isMaster ? (sp.regiune ?? "") : "" };
}

function daysBetween(de: string, pana: string) {
  const out: string[] = [];
  const d = new Date(`${de}T12:00:00Z`);
  while (out.length < MAX_DAYS) {
    const s = d.toISOString().slice(0, 10);
    if (s > pana) break;
    out.push(s);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export type AvailablePerson = {
  id: string;
  full_name: string;
  city: string | null;
  region: string | null;
  is_referee: boolean;
  is_table_official: boolean;
  /** games of that day the person is already nominated for */
  games: string[];
};

/**
 * Who is available, day by day, in the chosen hours: table officials (of a city) and/or referees
 * (whole region), without an unavailability overlapping those hours. Shared by the page and the PDF.
 */
export async function getAvailability(f: AvailabilityFilters, myRegion: string | null) {
  const supabase = await createSupabaseServer();
  const region = f.regiune || myRegion || "";
  const days = daysBetween(f.de, f.pana);

  const [{ data: people }, { data: unavailable }, { data: games }] = await Promise.all([
    supabase
      .from("profile_names")
      .select("id, full_name, region, is_referee, is_table_official, city")
      .or("is_referee.eq.true,is_table_official.eq.true")
      .order("full_name"),
    supabase
      .from("official_unavailability")
      .select("user_id, start_date, end_date, start_time, end_time, note")
      .lte("start_date", f.pana)
      .gte("end_date", f.de),
    supabase
      .from("games")
      .select("id, starts_at, gym:gyms(name, city), game_officials(user_id, status)")
      .gte("starts_at", bucharestToISO(f.de, "00:00"))
      .lte("starts_at", bucharestToISO(f.pana, "23:59")),
  ]);

  const cities = [
    ...new Set(
      (people ?? [])
        .filter((p) => p.is_table_official && (!region || p.region === region))
        .map((p) => p.city?.trim())
        .filter(Boolean) as string[],
    ),
  ].sort((a, b) => a.localeCompare(b, "ro"));

  // table officials of the city (or all, if no city chosen) and referees of the whole region
  const pool = (people ?? []).filter((p) => {
    if (region && p.region !== region) return false;
    const asTable = f.tip !== "arbitri" && p.is_table_official && (!f.oras || norm(p.city) === norm(f.oras));
    const asReferee = f.tip !== "masa" && p.is_referee;
    return asTable || asReferee;
  });

  const result = days.map((day) => {
    const available: AvailablePerson[] = [];
    let unavailableCount = 0;
    for (const p of pool) {
      const blocked = (unavailable ?? []).some(
        (u) =>
          u.user_id === p.id &&
          u.start_date <= day &&
          u.end_date >= day &&
          hoursOverlap(u.start_time, u.end_time, f.oraDe || null, f.oraPana || null),
      );
      if (blocked) {
        unavailableCount++;
        continue;
      }
      const busy = (games ?? [])
        .filter(
          (g) =>
            isoToBucharest(g.starts_at).date === day &&
            g.game_officials.some((o) => o.user_id === p.id && o.status !== "rejected"),
        )
        .map((g) => {
          const at = isoToBucharest(g.starts_at).time;
          const inHours = hoursOverlap(at, addMinutes(at, GAME_BLOCK_MINUTES), f.oraDe || null, f.oraPana || null);
          return `${inHours ? "⚠️ " : ""}meci ${at}${g.gym ? ` (${g.gym.city ?? g.gym.name})` : ""}`;
        });
      available.push({
        id: p.id,
        full_name: p.full_name,
        city: p.city,
        region: p.region,
        is_referee: !!p.is_referee && f.tip !== "masa",
        is_table_official: !!p.is_table_official && f.tip !== "arbitri",
        games: busy,
      });
    }
    return { day, available, unavailableCount };
  });

  return { days: result, cities, region, hours: hoursLabel(f.oraDe || null, f.oraPana || null) };
}
