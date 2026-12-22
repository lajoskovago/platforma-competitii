import { supabaseUrl } from "@/lib/supabase/url";

/** Pictures of club pages (cover, posts, photo albums, sponsors), in the public "club-media" bucket. */
export const CLUB_MEDIA = "club-media";
/** photos a club can keep in its albums (the free plan has 1 GB of storage for everything) */
export const CLUB_PHOTO_LIMIT = 60;
/** posts per club that send a push to followers in 24 hours; more are published without a push */
export const CLUB_PUSHES_PER_DAY = 3;

export function clubMediaUrl(path: string | null | undefined) {
  return path ? `${supabaseUrl()}/storage/v1/object/public/${CLUB_MEDIA}/${path}` : null;
}

/** Social links typed without https:// still work. */
export function externalUrl(v: string | null | undefined) {
  if (!v) return null;
  const t = v.trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** Sections of the club page's main column a club can show, hide and reorder. */
export const CLUB_SECTIONS = [
  { key: "news", label: "Noutăți" },
  { key: "games", label: "Următoarele meciuri" },
  { key: "results", label: "Rezultate recente" },
  { key: "gallery", label: "Galerie foto" },
] as const;
export type ClubSection = (typeof CLUB_SECTIONS)[number]["key"];
export const DEFAULT_SECTIONS: ClubSection[] = CLUB_SECTIONS.map((s) => s.key);

/** FiveCourt's colours, used when the club has not chosen its own. */
export const DEFAULT_PRIMARY = "#0A1628";
export const DEFAULT_ACCENT = "#FF5E1A";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const channel = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** White or navy text, whichever reads better on this colour. */
export function textOn(hex: string) {
  return contrast(hex, "#FFFFFF") >= contrast(hex, DEFAULT_PRIMARY) ? "#FFFFFF" : DEFAULT_PRIMARY;
}

/** The colour mixed with black (amount 0–1), for gradients. */
export function darken(hex: string, amount: number) {
  const [r, g, b] = rgb(hex).map((c) => Math.round(c * (1 - amount)));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export const isHexColor = (v: string | null | undefined): v is string => !!v && /^#[0-9a-fA-F]{6}$/.test(v);

/** Colours for a club's public page and its installed app. */
export function clubTheme(club: { color_primary?: string | null; color_accent?: string | null }) {
  const primary = isHexColor(club.color_primary) ? club.color_primary! : DEFAULT_PRIMARY;
  const accent = isHexColor(club.color_accent) ? club.color_accent! : DEFAULT_ACCENT;
  const text = textOn(primary);
  return {
    primary,
    accent,
    text,
    // dark text on a light colour: darken only a little, so the text stays readable across the gradient
    deep: darken(primary, text === "#FFFFFF" ? 0.45 : 0.12),
    /** The accent where it is readable on the header, else the header text colour. */
    kicker: contrast(accent, primary) >= 3 ? accent : text,
    onAccent: textOn(accent),
    custom: isHexColor(club.color_primary) || isHexColor(club.color_accent),
  };
}

/** The sections a club chose to show, in its order. */
export function clubSections(value: string[] | null | undefined): ClubSection[] {
  const keys = new Set<string>(DEFAULT_SECTIONS);
  const list = (value ?? DEFAULT_SECTIONS).filter((k): k is ClubSection => keys.has(k));
  return list.length ? list : DEFAULT_SECTIONS;
}
