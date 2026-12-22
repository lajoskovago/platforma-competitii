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

/** A team's own logo (optional): club managers of the team's club, or admins. Without it the team shows the club's logo. */
async function teamClub(teamId: string) {
  const { data } = await createSupabaseAdmin().from("teams").select("id, club_id, logo_path").eq("id", teamId).maybeSingle();
  return data;
}

export async function uploadTeamLogo(_: ActionState, fd: FormData): Promise<ActionState> {
  const team = await teamClub(str(fd, "team_id"));
  if (!team || !(await canEditClub(team.club_id))) return { error: "Nu aveți drept să schimbați logo-ul acestei echipe." };
  const file = fd.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Alegeți o imagine." };
  const ext = TYPES[file.type];
  if (!ext) return { error: "Logo-ul trebuie să fie PNG, JPG sau WebP." };
  if (file.size > MAX_BYTES) return { error: "Imaginea este prea mare (maxim 300 KB după micșorare)." };
  const admin = createSupabaseAdmin();
  const path = `teams/${team.id}/${Date.now()}.${ext}`;
  const { error: upErr } = await admin.storage
    .from("club-logos")
    .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (upErr) return { error: "Logo-ul nu a putut fi încărcat. Încercați din nou." };
  const { error } = await admin.from("teams").update({ logo_path: path }).eq("id", team.id);
  if (error) return { error: "Logo-ul nu a putut fi salvat." };
  if (team.logo_path) await admin.storage.from("club-logos").remove([team.logo_path]);
  publicDataChanged();
  refresh();
  return { ok: "Logo-ul echipei a fost salvat." };
}

export async function removeTeamLogo(_: ActionState, fd: FormData): Promise<ActionState> {
  const team = await teamClub(str(fd, "team_id"));
  if (!team || !(await canEditClub(team.club_id))) return { error: "Nu aveți drept să schimbați logo-ul acestei echipe." };
  if (!team.logo_path) return { ok: "Echipa folosește logo-ul clubului." };
  const admin = createSupabaseAdmin();
  await admin.from("teams").update({ logo_path: null }).eq("id", team.id);
  await admin.storage.from("club-logos").remove([team.logo_path]);
  publicDataChanged();
  refresh();
  return { ok: "Echipa folosește din nou logo-ul clubului." };
}
