import type { Database } from "@/lib/database.types";
import type { RankGame } from "@/lib/ranking";
import { supabaseUrl } from "@/lib/supabase/url";

export type PublicGame = Database["public"]["Views"]["public_games"]["Row"];
export type PublicGroup = Database["public"]["Views"]["public_groups"]["Row"];
export type News = Database["public"]["Tables"]["news"]["Row"];

/** A forfeit counts 20–0 (the team that did not show up gets 0). */
export const FORFEIT_SCORE = 20;

/** Score line of a played game; null while it is not played. */
export function gameScore(g: PublicGame) {
  if (g.status === "forfeit_home") return { home: 0, away: FORFEIT_SCORE, forfeit: "home" as const };
  if (g.status === "forfeit_away") return { home: FORFEIT_SCORE, away: 0, forfeit: "away" as const };
  if (g.status === "played" && g.home_score != null && g.away_score != null) {
    return { home: g.home_score, away: g.away_score, forfeit: null };
  }
  return null;
}

export function toRankGame(g: PublicGame): RankGame {
  return {
    home_team_id: g.home_team_id,
    away_team_id: g.away_team_id,
    home_label: g.home_label,
    away_label: g.away_label,
    label: g.label,
    status: g.status ?? "scheduled",
    home_score: g.home_score,
    away_score: g.away_score,
  };
}

/** Public URL of an image in the "news" bucket. */
export function newsImageUrl(path: string | null | undefined) {
  return path ? `${supabaseUrl()}/storage/v1/object/public/news/${path}` : null;
}

/** "Știre nouă: U12 Masculin!" -> "stire-noua-u12-masculin" */
export function slugify(text: string) {
  return (
    text
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "") || "stire"
  );
}

/** Region label of a group: "SR5", "SR6" or "SR5 + SR6". */
export function regionText(region: string | null | undefined) {
  return region ?? "SR5 + SR6";
}

const shortDate = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", weekday: "short", day: "numeric", month: "short" });
const longDate = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "long", year: "numeric" });

/** "sâm., 14 nov." */
export function shortDay(ts: string) {
  return shortDate.format(new Date(ts));
}

/** "14 noiembrie 2026" */
export function longDay(ts: string) {
  return longDate.format(new Date(ts));
}
