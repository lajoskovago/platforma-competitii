import "server-only";

/** Address of a club's installable app icon; `v` changes when the logo or colour does, so phones fetch it again. */
export function clubIconUrl(club: { slug: string | null; logo_path: string | null; color_primary?: string | null }, size: number, maskable = false) {
  const v = encodeURIComponent(`${club.logo_path ?? "x"}-${club.color_primary ?? ""}`).slice(-40);
  return `/cluburi/${club.slug}/app-icon/${size}${maskable ? "?m=1&" : "?"}v=${v}`;
}

/** Short name for the home screen (iPhone cuts after ~12 characters). */
export function clubShortName(name: string) {
  const clean = name
    .replace(/\b(A\.?C\.?S\.?|C\.?S\.?S\.?|C\.?S\.?M\.?|C\.?S\.?|S\.?C\.?|ACS|CSS|LPS|Clubul Sportiv|Asociația Clubul Sportiv)\b\.?/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = clean || name;
  return base.length > 14 ? base.split(" ").slice(0, 2).join(" ").slice(0, 14) : base;
}
