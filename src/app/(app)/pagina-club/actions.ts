"use server";

import { refresh } from "next/cache";
import { str, type ActionState } from "@/lib/action-state";
import { clubAccess, type ClubAccess } from "@/lib/club-access";
import { CLUB_MEDIA, CLUB_PHOTO_LIMIT, CLUB_SECTIONS, isHexColor, type ClubSection } from "@/lib/club-media";
import { notifyClubPost } from "@/lib/fan-push";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { publicDataChanged } from "@/lib/supabase/public";

/**
 * Club page editing. Club managers and Marketing edit everything; coaches write posts about
 * their own teams and change only their own posts. Writes use the service key after these checks.
 */

const TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };
const MAX_IMAGE = 800_000;
const NO_RIGHT = "Nu aveți drept să modificați pagina acestui club.";

const clip = (fd: FormData, k: string, max: number) => str(fd, k).slice(0, max);
const orNull = (v: string) => v || null;

function changed() {
  publicDataChanged();
  refresh();
}

/** Uploads a picture already shrunk in the browser. Returns its path, or an error message. */
async function putImage(file: FormDataEntryValue | null, clubId: string, folder: string): Promise<{ path?: string; error?: string }> {
  if (!(file instanceof File) || file.size === 0) return {};
  const ext = TYPES[file.type];
  if (!ext) return { error: "Imaginea trebuie să fie PNG, JPG sau WebP." };
  if (file.size > MAX_IMAGE) return { error: "Imaginea este prea mare (maxim 800 KB după micșorare)." };
  const path = `${clubId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await createSupabaseAdmin()
    .storage.from(CLUB_MEDIA)
    .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (error) return { error: "Imaginea nu a putut fi încărcată. Încercați din nou." };
  return { path };
}

async function dropImages(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (list.length) await createSupabaseAdmin().storage.from(CLUB_MEDIA).remove(list);
}

async function editor(fd: FormData): Promise<ClubAccess | null> {
  const a = await clubAccess(str(fd, "club_id"));
  return a?.canEdit ? a : null;
}

// ---------------------------------------------------------------- page details

export async function updateClubPage(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const founded = Number(str(fd, "founded"));
  const email = clip(fd, "contact_email", 200);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Adresa de email nu pare corectă." };
  const { error } = await createSupabaseAdmin()
    .from("clubs")
    .update({
      about: orNull(clip(fd, "about", 3000)),
      founded: Number.isInteger(founded) && founded >= 1850 && founded <= 2100 ? founded : null,
      website: orNull(clip(fd, "website", 300)),
      facebook: orNull(clip(fd, "facebook", 300)),
      instagram: orNull(clip(fd, "instagram", 300)),
      youtube: orNull(clip(fd, "youtube", 300)),
      tiktok: orNull(clip(fd, "tiktok", 300)),
      contact_email: orNull(email),
      contact_phone: orNull(clip(fd, "contact_phone", 40)),
      page_updated_at: new Date().toISOString(),
    })
    .eq("id", a.club.id);
  if (error) return { error: "Nu s-a putut salva. Încercați din nou." };
  changed();
  return { ok: "Datele clubului au fost salvate." };
}

export async function updateRecruitment(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const on = fd.get("recruit_on") === "on";
  const text = clip(fd, "recruit_text", 2000);
  if (on && text.length < 10) return { error: "Scrieți câteva rânduri: ce vârste primiți, unde și când sunt antrenamentele." };
  const { error } = await createSupabaseAdmin()
    .from("clubs")
    .update({ recruit_on: on, recruit_text: orNull(text), recruit_contact: orNull(clip(fd, "recruit_contact", 300)), page_updated_at: new Date().toISOString() })
    .eq("id", a.club.id);
  if (error) return { error: "Nu s-a putut salva. Încercați din nou." };
  changed();
  return { ok: on ? "Caseta „Vino la baschet” apare pe pagina clubului." : "Caseta „Vino la baschet” este ascunsă." };
}

export async function uploadClubCover(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const admin = createSupabaseAdmin();
  const { data: club } = await admin.from("clubs").select("cover_path").eq("id", a.club.id).maybeSingle();
  const up = await putImage(fd.get("image"), a.club.id, "cover");
  if (up.error) return { error: up.error };
  if (!up.path) return { error: "Alegeți o imagine." };
  await admin.from("clubs").update({ cover_path: up.path, page_updated_at: new Date().toISOString() }).eq("id", a.club.id);
  await dropImages([club?.cover_path]);
  changed();
  return { ok: "Imaginea de copertă a fost salvată." };
}

export async function removeClubCover(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const admin = createSupabaseAdmin();
  const { data: club } = await admin.from("clubs").select("cover_path").eq("id", a.club.id).maybeSingle();
  await admin.from("clubs").update({ cover_path: null }).eq("id", a.club.id);
  await dropImages([club?.cover_path]);
  changed();
  return { ok: "Imaginea de copertă a fost ștearsă." };
}

/** Page colours (also the installed app's colour) and which sections show, in which order. */
export async function updateClubDesign(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const reset = fd.get("reset_colors") === "on";
  const primary = str(fd, "color_primary");
  const accent = str(fd, "color_accent");
  if (!reset && (!isHexColor(primary) || !isHexColor(accent))) return { error: "Alegeți culorile din paletă." };
  const sections = CLUB_SECTIONS.map((sec, i) => ({ key: sec.key, show: fd.get(`show_${sec.key}`) === "on", pos: Number(str(fd, `pos_${sec.key}`)) || i + 1, i }))
    .filter((x) => x.show)
    .sort((x, y) => x.pos - y.pos || x.i - y.i)
    .map((x) => x.key as ClubSection);
  if (!sections.length) return { error: "Lăsați cel puțin o secțiune vizibilă." };
  const style = str(fd, "page_style") === "sport" ? "sport" : "classic";
  const { error } = await createSupabaseAdmin()
    .from("clubs")
    .update({
      color_primary: reset ? null : primary.toUpperCase(),
      color_accent: reset ? null : accent.toUpperCase(),
      page_sections: sections,
      page_style: style,
      page_updated_at: new Date().toISOString(),
    })
    .eq("id", a.club.id);
  if (error) return { error: "Nu s-a putut salva. Încercați din nou." };
  changed();
  return { ok: reset ? "Pagina folosește din nou culorile FiveCourt." : "Aspectul paginii a fost salvat." };
}

// ---------------------------------------------------------------- posts

export async function createClubPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await clubAccess(str(fd, "club_id"));
  if (!a || (!a.canEdit && !a.postTeamIds.length)) return { error: "Nu aveți drept să scrieți pe pagina acestui club." };
  const teamId = str(fd, "team_id") || null;
  if (teamId && !a.postTeamIds.includes(teamId)) return { error: "Puteți scrie doar despre echipele dvs." };
  if (!teamId && !a.canEdit) return { error: "Alegeți echipa despre care scrieți." };
  const title = clip(fd, "title", 140);
  const body = clip(fd, "body", 8000);
  if (title.length < 3) return { error: "Scrieți un titlu (cel puțin 3 caractere)." };
  const up = await putImage(fd.get("image"), a.club.id, "posts");
  if (up.error) return { error: up.error };

  const { data: post, error } = await createSupabaseAdmin()
    .from("club_posts")
    .insert({ club_id: a.club.id, team_id: teamId, title, body, image_path: up.path ?? null, created_by: a.user.id })
    .select("id")
    .single();
  if (error || !post) {
    await dropImages([up.path]);
    return { error: "Postarea nu a putut fi publicată. Încercați din nou." };
  }
  const pushed = fd.get("notify") === "on" ? await notifyClubPost(post.id) : false;
  changed();
  return {
    ok: pushed
      ? "Postarea a fost publicată și urmăritorii au primit o notificare."
      : fd.get("notify") === "on"
        ? "Postarea a fost publicată. Notificarea nu s-a trimis: clubul a trimis deja 3 notificări în ultimele 24 de ore."
        : "Postarea a fost publicată.",
  };
}

/** The post, if this user may change it: editors any post of the club, coaches only their own. */
async function ownPost(fd: FormData) {
  const a = await clubAccess(str(fd, "club_id"));
  if (!a) return null;
  const { data: post } = await createSupabaseAdmin()
    .from("club_posts")
    .select("id, club_id, created_by, image_path")
    .eq("id", str(fd, "post_id"))
    .eq("club_id", a.club.id)
    .maybeSingle();
  if (!post) return null;
  if (!a.canEdit && post.created_by !== a.user.id) return null;
  return { a, post };
}

export async function updateClubPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const own = await ownPost(fd);
  if (!own) return { error: "Nu puteți modifica această postare." };
  const { a, post } = own;
  const teamId = str(fd, "team_id") || null;
  if (teamId && !a.postTeamIds.includes(teamId)) return { error: "Puteți scrie doar despre echipele dvs." };
  if (!teamId && !a.canEdit) return { error: "Alegeți echipa despre care scrieți." };
  const title = clip(fd, "title", 140);
  if (title.length < 3) return { error: "Scrieți un titlu (cel puțin 3 caractere)." };
  const up = await putImage(fd.get("image"), a.club.id, "posts");
  if (up.error) return { error: up.error };
  const removeImage = fd.get("remove_image") === "on";
  const image_path = up.path ?? (removeImage ? null : post.image_path);
  const { error } = await createSupabaseAdmin()
    .from("club_posts")
    .update({ title, body: clip(fd, "body", 8000), team_id: teamId, image_path, updated_at: new Date().toISOString() })
    .eq("id", post.id);
  if (error) return { error: "Nu s-a putut salva. Încercați din nou." };
  if (image_path !== post.image_path) await dropImages([post.image_path]);
  changed();
  return { ok: "Postarea a fost salvată." };
}

export async function deleteClubPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const own = await ownPost(fd);
  if (!own) return { error: "Nu puteți șterge această postare." };
  await createSupabaseAdmin().from("club_posts").delete().eq("id", own.post.id);
  await dropImages([own.post.image_path]);
  changed();
  return { ok: "Postarea a fost ștearsă." };
}

// ---------------------------------------------------------------- photo albums

export async function createAlbum(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const title = clip(fd, "title", 120);
  if (title.length < 2) return { error: "Dați un nume albumului." };
  const takenOn = str(fd, "taken_on");
  const { error } = await createSupabaseAdmin()
    .from("club_albums")
    .insert({ club_id: a.club.id, title, taken_on: /^\d{4}-\d{2}-\d{2}$/.test(takenOn) ? takenOn : null, created_by: a.user.id });
  if (error) return { error: "Albumul nu a putut fi creat." };
  changed();
  return { ok: "Albumul a fost creat. Adăugați poze în el." };
}

export async function deleteAlbum(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const admin = createSupabaseAdmin();
  const albumId = str(fd, "album_id");
  const { data: photos } = await admin.from("club_photos").select("path").eq("album_id", albumId).eq("club_id", a.club.id);
  const { error } = await admin.from("club_albums").delete().eq("id", albumId).eq("club_id", a.club.id);
  if (error) return { error: "Albumul nu a putut fi șters." };
  await dropImages((photos ?? []).map((p) => p.path));
  changed();
  return { ok: "Albumul și pozele lui au fost șterse." };
}

/** One photo per call (the browser sends them one by one, already shrunk). */
export async function uploadClubPhoto(fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const admin = createSupabaseAdmin();
  const albumId = str(fd, "album_id");
  const { data: album } = await admin.from("club_albums").select("id").eq("id", albumId).eq("club_id", a.club.id).maybeSingle();
  if (!album) return { error: "Albumul nu există." };
  const { count } = await admin.from("club_photos").select("id", { count: "exact", head: true }).eq("club_id", a.club.id);
  if ((count ?? 0) >= CLUB_PHOTO_LIMIT)
    return { error: `Clubul are deja ${CLUB_PHOTO_LIMIT} de poze, cât încape. Ștergeți un album vechi ca să faceți loc.` };
  const up = await putImage(fd.get("image"), a.club.id, `photos/${album.id}`);
  if (up.error || !up.path) return { error: up.error ?? "Alegeți o poză." };
  const width = Number(str(fd, "width")) || null;
  const height = Number(str(fd, "height")) || null;
  const { error } = await admin
    .from("club_photos")
    .insert({ album_id: album.id, club_id: a.club.id, path: up.path, width, height, caption: orNull(clip(fd, "caption", 200)) });
  if (error) {
    await dropImages([up.path]);
    return { error: "Poza nu a putut fi salvată." };
  }
  publicDataChanged();
  return { ok: "Poza a fost adăugată." };
}

export async function photosUploaded(clubId: string) {
  const a = await clubAccess(clubId);
  if (a?.canEdit) changed();
}

export async function deletePhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const admin = createSupabaseAdmin();
  const { data: photo } = await admin.from("club_photos").select("id, path").eq("id", str(fd, "photo_id")).eq("club_id", a.club.id).maybeSingle();
  if (!photo) return { error: "Poza nu există." };
  await admin.from("club_photos").delete().eq("id", photo.id);
  await dropImages([photo.path]);
  changed();
  return { ok: "Poza a fost ștearsă." };
}

// ---------------------------------------------------------------- sponsors

export async function addClubSponsor(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const name = clip(fd, "name", 120);
  if (!name) return { error: "Scrieți numele sponsorului." };
  const admin = createSupabaseAdmin();
  const { count } = await admin.from("club_sponsors").select("id", { count: "exact", head: true }).eq("club_id", a.club.id);
  if ((count ?? 0) >= 20) return { error: "Cel mult 20 de sponsori." };
  const up = await putImage(fd.get("image"), a.club.id, "sponsors");
  if (up.error) return { error: up.error };
  const { error } = await admin
    .from("club_sponsors")
    .insert({ club_id: a.club.id, name, url: orNull(clip(fd, "url", 300)), logo_path: up.path ?? null, position: count ?? 0 });
  if (error) {
    await dropImages([up.path]);
    return { error: "Sponsorul nu a putut fi adăugat." };
  }
  changed();
  return { ok: "Sponsorul a fost adăugat." };
}

export async function removeClubSponsor(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await editor(fd);
  if (!a) return { error: NO_RIGHT };
  const admin = createSupabaseAdmin();
  const { data: sp } = await admin.from("club_sponsors").select("id, logo_path").eq("id", str(fd, "sponsor_id")).eq("club_id", a.club.id).maybeSingle();
  if (!sp) return { error: "Sponsorul nu există." };
  await admin.from("club_sponsors").delete().eq("id", sp.id);
  await dropImages([sp.logo_path]);
  changed();
  return { ok: "Sponsorul a fost șters." };
}
