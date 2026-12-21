"use server";

import { refresh } from "next/cache";
import { publicDataChanged } from "@/lib/supabase/public";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { notifyFansResult, notifyFansStart } from "@/lib/fan-push";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { createSupabaseServer } from "@/lib/supabase/server";
import { notifySheetReady } from "@/lib/coach-push";

export async function createPracticeSheet(): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("create_practice_sheet");
  if (error) return dbError(error);
  redirect(`/foaie/${data}`);
}

export async function deletePracticeSheet(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.from("scoresheets").delete().eq("id", str(fd, "sheet_id")).eq("is_practice", true).select("id");
  if (error) return dbError(error);
  if (!data?.length) return { error: "Puteți șterge doar meciurile de test create de dvs." };
  publicDataChanged();
  refresh();
  return {};
}

/** Open the digital sheet of a game (locks the coaches' lists). */
export async function openGameSheet(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const minutes = Number(str(fd, "period_minutes") || 10);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 20) return { error: "Durata unui sfert: între 1 și 20 de minute." };
  const gameId = str(fd, "game_id");
  const { data, error } = await supabase.rpc("open_scoresheet", { p_game_id: gameId, p_period_minutes: minutes });
  if (error) return dbError(error);
  after(() => notifyFansStart(gameId)); // fans following the teams: "the game starts"
  redirect(`/foaie/${data}`);
}

/** After "Încheie meciul": tell the fans following the teams the final score (once per game). */
export async function announceSheetResult(sheetId: string): Promise<void> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data } = await supabase.from("scoresheets").select("game_id, status, is_practice").eq("id", sheetId).maybeSingle();
  if (!data?.game_id || data.is_practice || data.status !== "ended") return;
  const gameId = data.game_id;
  after(() => notifyFansResult(gameId));
  after(() => notifySheetReady(gameId)); // coaches / club managers: the PDF is ready
}

/** Before the game: add a player with only a name and number to a team's list. */
export async function rosterQuickAdd(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const last = str(fd, "last_name");
  const first = str(fd, "first_name");
  const nr = str(fd, "jersey_number");
  if (!last || !first) return { error: "Completați numele și prenumele." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("roster_quick_add", {
    p_game_id: str(fd, "game_id"),
    p_team_id: str(fd, "team_id"),
    p_first: first,
    p_last: last,
    p_jersey: nr,
  });
  if (error) {
    if (error.code === "23505") return { error: `Numărul ${nr} este deja folosit în această listă.` };
    return dbError(error);
  }
  publicDataChanged();
  refresh();
  return { ok: `${last} ${first} (#${nr}) a fost adăugat pe listă.` };
}

/** Sign the sheet in one of the roles the user may sign now (drawn signature as a PNG data URL). */
export async function signSheet(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const image = str(fd, "image");
  if (!image.startsWith("data:image/png;base64,")) return { error: "Desenați semnătura înainte de a salva." };
  if (image.length > 290_000) return { error: "Semnătura este prea mare. Ștergeți și semnați din nou." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("sign_sheet", { p_sheet_id: str(fd, "sheet_id"), p_role: str(fd, "role"), p_image: image });
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Semnătura a fost salvată." };
}

/** Withdraw one's own signature. */
export async function unsignSheet(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("unsign_sheet", { p_sheet_id: str(fd, "sheet_id"), p_role: str(fd, "role") });
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Semnătura a fost retrasă." };
}

/** Typed name of an official (games without nominations and practice sheets); changing it removes that line's signature. */
export async function setSheetOfficialName(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("set_sheet_official_name", {
    p_sheet_id: str(fd, "sheet_id"),
    p_role: str(fd, "role"),
    p_name: str(fd, "name"),
  });
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Numele a fost salvat." };
}

/** Doctor of the game: name, and the stamp photographed from paper (background removed on the phone). */
export async function setSheetDoctor(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const sheetId = str(fd, "sheet_id");
  const supabase = await createSupabaseServer();
  if (fd.has("name")) {
    const { error } = await supabase.rpc("set_sheet_doctor", { p_sheet_id: sheetId, p_name: str(fd, "name") });
    if (error) return dbError(error);
  }
  if (fd.get("remove_stamp") === "1") {
    const { error } = await supabase.rpc("set_sheet_doctor_stamp", { p_sheet_id: sheetId, p_stamp: null as unknown as string /* null removes it */ });
    if (error) return dbError(error);
    publicDataChanged();
    refresh();
    return { ok: "Ștampila a fost ștearsă." };
  }
  const stamp = str(fd, "stamp");
  if (stamp) {
    if (!stamp.startsWith("data:image/png;base64,")) return { error: "Fotografiați ștampila." };
    if (stamp.length > 390_000) return { error: "Imaginea ștampilei este prea mare. Încercați din nou, mai aproape." };
    const { error } = await supabase.rpc("set_sheet_doctor_stamp", { p_sheet_id: sheetId, p_stamp: stamp });
    if (error) return dbError(error);
    publicDataChanged();
    refresh();
    return { ok: "Ștampila a fost salvată." };
  }
  publicDataChanged();
  refresh();
  return { ok: "Numele medicului a fost salvat." };
}
