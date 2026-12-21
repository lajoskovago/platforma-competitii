"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import { str, type ActionState } from "@/lib/action-state";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { publicDataChanged } from "@/lib/supabase/public";

const TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };
const MAX_BYTES = 300_000;

/** Club managers of that club, or admins. */
async function canEditClub(clubId: string) {
  const user = await requireUser();
  return user.isAdmin || user.managedClubIds.includes(clubId);
}

/** Upload (or replace) a club's logo. The browser has already shrunk it to a small square-ish image. */
export async function uploadClubLogo(_: ActionState, fd: FormData): Promise<ActionState> {
  const clubId = str(fd, "club_id");
  if (!clubId || !(await canEditClub(clubId))) return { error: "Nu aveți drept să schimbați logo-ul acestui club." };
  const file = fd.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Alegeți o imagine." };
  const ext = TYPES[file.type];
  if (!ext) return { error: "Logo-ul trebuie să fie PNG, JPG sau WebP." };
  if (file.size > MAX_BYTES) return { error: "Imaginea este prea mare (maxim 300 KB după micșorare)." };

  const admin = createSupabaseAdmin();
  const { data: club } = await admin.from("clubs").select("logo_path").eq("id", clubId).maybeSingle();
  if (!club) return { error: "Clubul nu există." };

  // a new name each time, so browsers and the CDN never show the old logo
  const path = `${clubId}/${Date.now()}.${ext}`;
  const { error: upErr } = await admin.storage
    .from("club-logos")
    .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (upErr) return { error: "Logo-ul nu a putut fi încărcat. Încercați din nou." };
  const { error } = await admin.from("clubs").update({ logo_path: path }).eq("id", clubId);
  if (error) return { error: "Logo-ul nu a putut fi salvat." };
  if (club.logo_path) await admin.storage.from("club-logos").remove([club.logo_path]);

  publicDataChanged();
  refresh();
  return { ok: "Logo-ul a fost salvat." };
}

export async function removeClubLogo(_: ActionState, fd: FormData): Promise<ActionState> {
  const clubId = str(fd, "club_id");
  if (!clubId || !(await canEditClub(clubId))) return { error: "Nu aveți drept să schimbați logo-ul acestui club." };
  const admin = createSupabaseAdmin();
  const { data: club } = await admin.from("clubs").select("logo_path").eq("id", clubId).maybeSingle();
  if (!club?.logo_path) return { ok: "Clubul nu are logo." };
  await admin.from("clubs").update({ logo_path: null }).eq("id", clubId);
  await admin.storage.from("club-logos").remove([club.logo_path]);
  publicDataChanged();
  refresh();
  return { ok: "Logo-ul a fost șters." };
}
