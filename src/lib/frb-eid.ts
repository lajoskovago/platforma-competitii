import "server-only";
import type { Json } from "@/lib/database.types";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/**
 * FRB eID: the digital licence card (get.yourpass.eu), opened from the QR code on the card.
 * Its page cannot be shown in an iframe (X-Frame-Options: DENY), so the server reads the card's
 * fields and the app shows them as a card of its own, with a link to the official one.
 * The CNP on the page is never kept.
 */
export const EID_URL = /^https:\/\/get\.yourpass\.eu\/[0-9a-fA-F-]{36}$/;
const PHOTO_URL = /^https:\/\/yrps\.s3\.amazonaws\.com\/[\w\-./]+\.(png|jpe?g|webp)$/i;
const FRESH_MS = 15 * 60_000; // re-read a card at most every 15 minutes (unless asked)

export type EidCard = {
  frbId: string | null;
  name: string | null;
  born: string | null;
  country: string | null;
  club: string | null;
  status: string | null;
  season: string | null;
  medicalStart: string | null;
  medicalEnd: string | null;
  rightToPlay: string | null;
  initialRegistration: string | null;
  latestClub: string | null;
  photo: string | null;
};

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

/** The card's label → value pairs, front then back (first value of a label wins). */
export function parseEid(html: string): EidCard {
  const fields = new Map<string, string>();
  const re = /<label>([\s\S]*?)<\/label>\s*<span[^>]*data-content="([^"]*)"/g;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const label = decode(m[1]).toLowerCase();
    if (label.includes("gov")) continue; // CNP: never kept
    if (!fields.has(label)) fields.set(label, decode(m[2]));
  }
  const get = (...labels: string[]) => {
    for (const l of labels) {
      const v = fields.get(l.toLowerCase());
      if (v) return v;
    }
    return null;
  };
  const latest = [...fields.entries()].find(([k]) => k.includes("latest club"))?.[1] ?? null;
  const photoMatch = html.match(/class="fieldset thumbnail[^"]*"[^>]*>\s*<img[^>]*src="([^"]+)"/);
  const photo = photoMatch && PHOTO_URL.test(photoMatch[1]) ? photoMatch[1] : null;
  return {
    frbId: get("FRB ID", "ID"),
    name: get("Full name", "Name"),
    born: get("Born"),
    country: get("Country", "Country of Birth"),
    club: get("Club"),
    status: get("Status"),
    season: get("Season"),
    medicalStart: get("Medical Visa Start"),
    medicalEnd: get("Medical Visa End"),
    rightToPlay: get("Right to Play End"),
    initialRegistration: get("Initial Registration"),
    latestClub: latest ? latest.replace(/^[^\p{L}\d]+/u, "") : null,
    photo,
  };
}

async function fetchEid(url: string): Promise<EidCard> {
  if (!EID_URL.test(url)) throw new Error("link invalid");
  const res = await fetch(url, {
    headers: {
      // the page refuses some browsers; it is the same page a phone opens from the QR code
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      Accept: "text/html",
    },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const card = parseEid(await res.text());
  if (!card.frbId && !card.name) throw new Error("cardul nu a putut fi citit");
  return card;
}

export type EidPlayer = {
  id: string;
  frb_eid_url: string | null;
  frb_eid: unknown;
  frb_eid_checked_at: string | null;
  frb_licence: string | null;
  medical_valid_until: string | null;
};

export type EidResult = { card: EidCard | null; checkedAt: string | null; error: string | null };

/**
 * Read the cards of these players (only those not read in the last 15 minutes, or all with `force`),
 * keep them, and fill in the FRB number (if missing) and the medical visa end from the card.
 */
export async function refreshEid(players: EidPlayer[], force = false): Promise<Map<string, EidResult>> {
  const out = new Map<string, EidResult>();
  const admin = createSupabaseAdmin();
  const now = Date.now();
  const due = players.filter(
    (p) =>
      p.frb_eid_url &&
      (force || !p.frb_eid_checked_at || now - new Date(p.frb_eid_checked_at).getTime() > FRESH_MS),
  );
  for (const p of players) {
    out.set(p.id, { card: (p.frb_eid as EidCard | null) ?? null, checkedAt: p.frb_eid_checked_at, error: null });
  }
  // a few at a time, to be gentle with their site
  for (let i = 0; i < due.length; i += 6) {
    await Promise.all(
      due.slice(i, i + 6).map(async (p) => {
        try {
          const card = await fetchEid(p.frb_eid_url!);
          const checkedAt = new Date().toISOString();
          const update: { frb_eid: Json; frb_eid_checked_at: string; frb_licence?: string; medical_valid_until?: string } = {
            frb_eid: card as unknown as Json,
            frb_eid_checked_at: checkedAt,
          };
          if (!p.frb_licence && card.frbId) update.frb_licence = card.frbId;
          if (card.medicalEnd && /^\d{4}-\d{2}-\d{2}$/.test(card.medicalEnd) && card.medicalEnd !== p.medical_valid_until) {
            update.medical_valid_until = card.medicalEnd;
          }
          await admin.from("players").update(update).eq("id", p.id);
          out.set(p.id, { card, checkedAt, error: null });
        } catch (e) {
          const prev = out.get(p.id)!;
          out.set(p.id, { ...prev, error: e instanceof Error ? e.message : "eroare" });
        }
      }),
    );
  }
  return out;
}
