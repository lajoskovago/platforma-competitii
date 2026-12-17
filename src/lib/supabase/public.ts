import "server-only";
import { createClient } from "@supabase/supabase-js";
import { revalidateTag } from "next/cache";
import type { Database } from "@/lib/database.types";
import { supabaseUrl } from "@/lib/supabase/url";

/** Cache tag on every public read; cleared by `publicDataChanged()`. */
export const PUBLIC_TAG = "public-data";

/**
 * How long public reads are reused (seconds), across all visitors:
 * - `PUBLIC_TTL`: games, standings, news, clubs. Admin edits clear it at once (publicDataChanged);
 *   changes made elsewhere (e.g. a scoresheet ending) show up within this time.
 * - `LIVE_TTL`: live scores, which the pages poll every few seconds.
 */
export const PUBLIC_TTL = 30;
export const LIVE_TTL = 4;

/**
 * Client for the public (logged-out) pages. Uses the publishable key without a
 * session, so it can read only the public_* views and the published news granted to `anon`.
 *
 * Every request is cached by Next.js (keyed on URL, method and body) for `revalidate` seconds,
 * so many visitors watching the same page cost one database read per period, not one each.
 * Pass `revalidate: 0` for reads that must always be fresh.
 */
export function createSupabasePublic({ revalidate = PUBLIC_TTL }: { revalidate?: number } = {}) {
  const cachedFetch: typeof fetch = (input, init) =>
    revalidate > 0
      ? fetch(input, { ...init, cache: "force-cache", next: { revalidate, tags: [PUBLIC_TAG] } })
      : fetch(input, { ...init, cache: "no-store" });
  return createClient<Database>(supabaseUrl(), process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: cachedFetch },
  });
}

/** Call from Server Actions that change what the public site shows (games, results, groups, news, clubs). */
export function publicDataChanged() {
  revalidateTag(PUBLIC_TAG, { expire: 0 });
}
