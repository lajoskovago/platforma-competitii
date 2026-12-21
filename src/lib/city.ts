/**
 * City names are typed by hand ("Cluj Napoca", "Cluj-Napoca", "TARGU MURES", "Tîrgu Mureș"...).
 * Compare them by key: no diacritics, lower case, dashes = spaces, "tirgu" = "targu".
 * Mirrors public.city_key() in the database.
 */
export function cityKey(c: string | null | undefined): string {
  return (c ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[-\s]+/g, " ")
    .trim()
    .replace(/\btirgu\b/g, "targu");
}

export const sameCity = (a: string | null | undefined, b: string | null | undefined) => cityKey(a) === cityKey(b);

/** One entry per city (first spelling seen wins), sorted, for city filters. */
export function uniqueCities(list: (string | null | undefined)[]): string[] {
  const byKey = new Map<string, string>();
  for (const c of list) {
    const k = cityKey(c);
    if (k && !byKey.has(k)) byKey.set(k, c!.trim());
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "ro"));
}
