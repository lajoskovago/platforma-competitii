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
import { siteOrigin } from "@/lib/site-url";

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

/**
 * Parse a pasted team list, one player per line: "6 – Macarie Dragoș", "Macarie Dragoș 6",
 * "Macarie Dragoș, 12.03.2014". Number and birth date are optional; the first word is the last name.
 */
function parsePlayerLines(text: string) {
  const out: { last_name: string; first_name: string; jersey_number: string | null; birth_date: string | null }[] = [];
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.replace(/[\t;|]+/g, " ").trim();
    if (!line) continue;
    let birth: string | null = null;
    const ro = line.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
    const iso = line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (iso) {
      birth = `${iso[1]}-${iso[2]}-${iso[3]}`;
      line = line.replace(iso[0], " ");
    } else if (ro) {
      birth = `${ro[3]}-${ro[2].padStart(2, "0")}-${ro[1].padStart(2, "0")}`;
      line = line.replace(ro[0], " ");
    }
    let jersey: string | null = null;
    const lead = line.match(/^#?(00|\d{1,2})\s*[-–—.:)]?\s+/);
    const tail = line.match(/\s#?(00|\d{1,2})$/);
    if (lead) {
      jersey = lead[1];
      line = line.slice(lead[0].length);
    } else if (tail) {
      jersey = tail[1];
      line = line.slice(0, -tail[0].length);
    }
    const words = line
      .replace(/[,]+/g, " ")
      .replace(/^[-–—.:)\s]+|[-–—.:\s]+$/g, "")
      .split(/\s+/)
      .filter(Boolean);
    if (words.length < 2 || words.some((w) => /\d/.test(w))) {
      bad.push(raw.trim());
      continue;
    }
    if (jersey && !JERSEY_RE.test(jersey)) jersey = null;
    out.push({ last_name: words[0], first_name: words.slice(1).join(" "), jersey_number: jersey, birth_date: birth });
  }
  return { players: out, bad };
}

/** Add several players at once from a pasted list (number, name, optional birth date), to the chosen teams. */
export async function createPlayersFromList(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!user.isAdmin && !user.clubDataConfirmedAt) {
    return { error: "Confirmați mai întâi, deasupra listei, că aveți acordul părinților pentru datele jucătorilor." };
  }
  const clubId = str(fd, "club_id");
  const gender = str(fd, "gender");
  if (gender !== "M" && gender !== "F") return { error: "Alegeți sexul jucătorilor din listă." };
  const teamIds = fd.getAll("team_id").map(String).filter(Boolean);
  const { players, bad } = parsePlayerLines(str(fd, "list"));
  if (!players.length) return { error: "Nu am găsit niciun jucător. Scrieți câte unul pe rând, de exemplu: 6 – Popescu Andrei" };
  if (players.length > 40) return { error: "Cel mult 40 de jucători odată." };

  const supabase = await createSupabaseServer();
  // skip players already in the club (same name)
  const { data: existing } = await supabase.from("players").select("first_name, last_name").eq("club_id", clubId);
  const key = (p: { first_name: string; last_name: string }) => `${p.last_name} ${p.first_name}`.toLocaleLowerCase("ro");
  const have = new Set((existing ?? []).map(key));
  const fresh = players.filter((p) => !have.has(key(p)));
  const skipped = players.length - fresh.length;
  if (!fresh.length) return { error: "Toți jucătorii din listă sunt deja în club." };

  const { data, error } = await supabase
    .from("players")
    .insert(fresh.map((p) => ({ ...p, gender, club_id: clubId })))
    .select("id");
  if (error) return dbError(error);
  if (teamIds.length && data?.length) {
    const { error: e2 } = await supabase
      .from("player_teams")
      .insert(data.flatMap((p) => teamIds.map((team_id) => ({ player_id: p.id, team_id }))));
    if (e2) return { error: `Jucătorii au fost adăugați, dar nu și la echipă: ${dbError(e2).error}` };
  }
  refresh();
  const parts = [`${fresh.length} ${fresh.length === 1 ? "jucător adăugat" : "jucători adăugați"}.`];
  if (skipped) parts.push(`${skipped} erau deja în club.`);
  if (bad.length) parts.push(`Rânduri neînțelese: ${bad.slice(0, 5).join("; ")}${bad.length > 5 ? "…" : ""}.`);
  if (fresh.some((p) => !p.birth_date)) parts.push("Completați datele de naștere din pagina fiecărui jucător.");
  return { ok: parts.join(" ") };
}

/** Same medical clearance date for several players (clubs do the checks for a whole team at once). */
export async function setMedicalForPlayers(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const date = str(fd, "medical_valid_until");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Alegeți data până la care este valabilă viza." };
  const ids = fd.getAll("player_id").map(String).filter(Boolean).slice(0, 200);
  if (!ids.length) return { error: "Bifați jucătorii." };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.from("players").update({ medical_valid_until: date }).in("id", ids).select("id");
  if (error) return dbError(error);
  refresh();
  const n = data?.length ?? 0;
  if (!n) return { error: "Nu puteți modifica acești jucători." };
  return { ok: `Viza medicală a fost actualizată pentru ${n} ${n === 1 ? "jucător" : "jucători"}.` };
}

/** A link the coach sends to a parent (WhatsApp): the parent signs the agreement on their own phone. */
export async function createConsentLink(playerId: string): Promise<{ url?: string; error?: string }> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.from("consent_links").insert({ player_id: playerId }).select("token").single();
  if (error || !data) return { error: "Nu am putut crea linkul." };
  return { url: `${await siteOrigin()}/acord/${data.token}` };
}
