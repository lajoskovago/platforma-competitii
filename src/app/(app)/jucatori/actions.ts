"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { JERSEY_RE } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";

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
  await requireUser();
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
  return { ok: `${f.row.last_name} ${f.row.first_name} a fost adăugat. Licența: ${data.licence}` };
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
