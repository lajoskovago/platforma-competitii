/** Free tags on news: trimmed, single spaces, at most 10, no duplicates (case and diacritics ignored). */
export const tagKey = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();

/**
 * Parses "Turneul 2, u14m, Arbitri" into tags. A tag already used elsewhere keeps its
 * existing spelling, so "u14m" becomes "U14M" when that is how it was written before.
 */
export function parseTags(input: string, existing: string[]): string[] {
  const known = new Map(existing.map((t) => [tagKey(t), t]));
  const out = new Map<string, string>();
  for (const raw of input.split(/[,;\n#]/)) {
    const t = raw.replace(/\s+/g, " ").trim().slice(0, 30);
    if (!t) continue;
    const k = tagKey(t);
    if (!out.has(k)) out.set(k, known.get(k) ?? t);
  }
  return [...out.values()].slice(0, 10);
}

export const tagHref = (t: string) => `/stiri?eticheta=${encodeURIComponent(t)}`;
