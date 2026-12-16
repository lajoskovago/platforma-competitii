"use server";

import { normaliseEidUrl } from "@/lib/eid-qr";
import { refreshEid } from "@/lib/frb-eid";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { JERSEY_RE } from "@/lib/players";
import { CONSENT_VERSION } from "@/lib/legal";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

/** Fields shared by "add" and "edit"; returns an error message or the row values. */
function playerFields(fd: FormData) {
  const first_name = str(fd, "first_name");
  const last_name = str(fd, "last_name");
  const birth_date = str(fd, "birth_date");
  const gender = str(fd, "gender");
  const jersey = str(fd, "jersey_number");
  const medical = str(fd, "medical_valid_until");
  if (!first_name || !last_name) return { error: "Completați numele și prenumele." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth_date)) return { error: "Completați data nașterii." };
  if (gender !== "M" && gender !== "F") return { error: "Alegeți sexul jucătorului." };
  if (jersey && !JERSEY_RE.test(jersey)) return { error: "Numărul de tricou trebuie să fie între 0 și 99 (sau 00)." };
  if (medical && !/^\d{4}-\d{2}-\d{2}$/.test(medical)) return { error: "Data vizei medicale nu este validă." };
  return {
    row: {
      first_name,
      last_name,
      birth_date,
      gender,
      jersey_number: jersey || null,
      medical_valid_until: medical || null,
      notes: str(fd, "notes") || null,
    },
  };
}

export async function createPlayer(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!user.isAdmin && !user.clubDataConfirmedAt) {
    return { error: "Confirmați mai întâi, deasupra listei, că aveți acordul părinților pentru datele jucătorilor." };
  }
  const f = playerFields(fd);
  if ("error" in f) return { error: f.error };
  const clubId = str(fd, "club_id");
  const teamIds = fd.getAll("team_id").map(String).filter(Boolean);
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from("players")
    .insert({ ...f.row, club_id: clubId })
    .select("id, licence")
    .single();
  if (error) return dbError(error);
  if (teamIds.length) {
    const { error: e2 } = await supabase.from("player_teams").insert(teamIds.map((team_id) => ({ player_id: data.id, team_id })));
    if (e2) return { error: `Jucătorul a fost adăugat (licența ${data.licence}), dar nu și la echipă: ${dbError(e2).error}` };
  }
  refresh();
  return {
    ok: `${f.row.last_name} ${f.row.first_name} a fost adăugat. Licența: ${data.licence}. Nu uitați să cereți acordul părintelui (din pagina jucătorului).`,
  };
}

export async function updatePlayer(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const f = playerFields(fd);
  if ("error" in f) return { error: f.error };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.from("players").update(f.row).eq("id", str(fd, "player_id")).select("id");
  if (error) return dbError(error);
  if (!data?.length) return { error: "Nu puteți modifica acest jucător." };
  refresh();
  return { ok: "Datele jucătorului au fost salvate." };
}

/**
 * Team assignment: only the teams the form offered (`offered`) are touched,
 * so a coach never removes the player from another coach's team.
 */
export async function savePlayerTeams(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const playerId = str(fd, "player_id");
  const offered = new Set(fd.getAll("offered").map(String));
  const wanted = new Set(fd.getAll("team_id").map(String).filter((t) => offered.has(t)));
  const supabase = await createSupabaseServer();
  const { data: current } = await supabase.from("player_teams").select("team_id").eq("player_id", playerId);
  const have = new Set((current ?? []).map((r) => r.team_id));
  const add = [...wanted].filter((t) => !have.has(t));
  const remove = [...have].filter((t) => offered.has(t) && !wanted.has(t));
  if (add.length) {
    const { error } = await supabase.from("player_teams").insert(add.map((team_id) => ({ player_id: playerId, team_id })));
    if (error) return dbError(error);
  }
  if (remove.length) {
    const { error } = await supabase.from("player_teams").delete().eq("player_id", playerId).in("team_id", remove);
    if (error) return dbError(error);
  }
  refresh();
  return { ok: "Echipele au fost salvate." };
}

export async function deletePlayer(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.from("players").delete().eq("id", str(fd, "player_id")).select("club_id");
  if (error) {
    if (error.code === "23503") {
      return { error: "Jucătorul apare pe foi de joc și nu poate fi șters, ca să rămână istoricul meciurilor." };
    }
    return dbError(error);
  }
  if (!data?.length) return { error: "Nu puteți șterge acest jucător." };
  redirect(`/jucatori?club=${data[0].club_id}`);
}

/** Admins only: move the player to another club. The licence and history stay. */
export async function transferPlayer(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!user.isAdmin) return { error: "Doar administratorii pot transfera jucători." };
  const toClub = str(fd, "to_club_id");
  if (!toClub) return { error: "Alegeți clubul nou." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("players").update({ club_id: toClub }).eq("id", str(fd, "player_id"));
  if (error) return dbError(error);
  refresh();
  return { ok: "Transferul a fost înregistrat. Jucătorul trebuie repartizat la echipele noului club." };
}

const LICENCE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_LICENCE = 5 * 1024 * 1024;

/**
 * FRB licence: number, visa "valid until" date and, optionally, a new document (PDF or image).
 * Only the club's people and admins; the file goes to a private bucket through the server.
 */
export async function savePlayerLicence(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const playerId = str(fd, "player_id");
  const number = str(fd, "frb_licence");
  const validUntil = str(fd, "frb_licence_valid_until");
  if (number.length > 30) return { error: "Numărul legitimației este prea lung." };
  if (validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return { error: "Data de valabilitate nu este validă." };
  const eidRaw = str(fd, "frb_eid_url");
  const eidUrl = eidRaw ? normaliseEidUrl(eidRaw) : null;
  if (eidRaw && !eidUrl) return { error: "Linkul FRB eID trebuie să fie de forma https://get.yourpass.eu/… (din codul QR al cardului)." };
  const file = fd.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile) {
    if (!LICENCE_TYPES[file.type]) return { error: "Legitimația trebuie să fie PDF sau imagine (JPG, PNG, WebP)." };
    if (file.size > MAX_LICENCE) return { error: "Fișierul are peste 5 MB. Alegeți unul mai mic (sau o poză mai mică)." };
  }

  const supabase = await createSupabaseServer();
  const { data: p } = await supabase.from("players").select("id, club_id, frb_licence_file, frb_eid_url").eq("id", playerId).maybeSingle();
  if (!p) return { error: "Jucătorul nu există." };
  const { data: allowed } = await supabase.rpc("can_manage_club_players", { p_club_id: p.club_id });
  if (!allowed) return { error: "Nu puteți modifica legitimația acestui jucător." };

  const update: {
    frb_licence: string | null;
    frb_licence_valid_until: string | null;
    frb_eid_url: string | null;
    frb_licence_file?: string;
    frb_licence_uploaded_at?: string;
  } = {
    frb_licence: number || null,
    frb_licence_valid_until: validUntil || null,
    frb_eid_url: eidUrl,
  };
  const admin = createSupabaseAdmin();
  if (hasFile) {
    const path = `${p.club_id}/${p.id}/${crypto.randomUUID()}.${LICENCE_TYPES[file.type]}`;
    const { error: upErr } = await admin.storage.from("player-licences").upload(path, file, { contentType: file.type });
    if (upErr) return { error: `Fișierul nu a putut fi încărcat: ${upErr.message}` };
    update.frb_licence_file = path;
    update.frb_licence_uploaded_at = new Date().toISOString();
  }
  const { error } = await supabase.from("players").update(update).eq("id", playerId);
  if (error) {
    if (update.frb_licence_file) await admin.storage.from("player-licences").remove([update.frb_licence_file]);
    return dbError(error);
  }
  if (hasFile && p.frb_licence_file) await admin.storage.from("player-licences").remove([p.frb_licence_file]);
  // a new FRB eID link: read the card now (FRB number, medical visa)
  let eidNote = "";
  if (eidUrl && eidUrl !== p.frb_eid_url) {
    const { data: fresh } = await admin
      .from("players")
      .select("id, frb_eid_url, frb_eid, frb_eid_checked_at, frb_licence, medical_valid_until")
      .eq("id", p.id)
      .single();
    const r = fresh ? (await refreshEid([fresh], true)).get(p.id) : null;
    eidNote = r?.card ? ` Cardul FRB eID a fost citit (${r.card.status ?? "status necunoscut"}).` : " Cardul FRB eID nu a putut fi citit acum.";
  }
  refresh();
  return { ok: (hasFile ? "Legitimația a fost încărcată." : "Datele legitimației au fost salvate.") + eidNote };
}

export async function deletePlayerLicenceFile(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data: p } = await supabase.from("players").select("id, club_id, frb_licence_file").eq("id", str(fd, "player_id")).maybeSingle();
  if (!p?.frb_licence_file) return { error: "Nu există niciun fișier încărcat." };
  const { data: allowed } = await supabase.rpc("can_manage_club_players", { p_club_id: p.club_id });
  if (!allowed) return { error: "Nu puteți modifica legitimația acestui jucător." };
  const { error } = await supabase.from("players").update({ frb_licence_file: null, frb_licence_uploaded_at: null }).eq("id", p.id);
  if (error) return dbError(error);
  await createSupabaseAdmin().storage.from("player-licences").remove([p.frb_licence_file]);
  refresh();
  return { ok: "Fișierul legitimației a fost șters." };
}

/** The parent / guardian (or the adult player) signs the agreement on the coach's phone. */
export async function savePlayerConsent(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const playerId = str(fd, "player_id");
  const signerName = str(fd, "signer_name");
  const relationship = str(fd, "relationship");
  const phone = str(fd, "signer_phone");
  const image = str(fd, "image");
  if (signerName.length < 3) return { error: "Completați numele celui care semnează." };
  if (!["parent", "guardian", "player"].includes(relationship)) return { error: "Alegeți cine semnează." };
  if (fd.get("agree") !== "on" || fd.get("health") !== "on") return { error: "Bifați ambele acorduri." };
  if (!image.startsWith("data:image/png;base64,")) return { error: "Semnați în chenar." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("player_consents").insert({
    player_id: playerId,
    signer_name: signerName,
    relationship,
    signer_phone: phone || null,
    version: CONSENT_VERSION,
    image,
    collected_by: user.id,
  });
  if (error) return dbError(error);
  redirect(`/jucatori/${playerId}?acord=1`);
}

/** The parent withdrew the agreement: kept with the date, the player shows "fără acord". */
export async function revokePlayerConsent(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("revoke_player_consent", { p_id: str(fd, "consent_id") });
  if (error) return dbError(error);
  refresh();
  return { ok: "Acordul a fost retras." };
}
