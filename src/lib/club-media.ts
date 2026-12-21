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
