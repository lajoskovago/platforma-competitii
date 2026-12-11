"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { createSupabaseServer } from "@/lib/supabase/server";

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
  refresh();
  return {};
}

/** Open the digital sheet of a game (locks the coaches' lists). */
export async function openGameSheet(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const minutes = Number(str(fd, "period_minutes") || 10);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 20) return { error: "Durata unui sfert: între 1 și 20 de minute." };
  const { data, error } = await supabase.rpc("open_scoresheet", { p_game_id: str(fd, "game_id"), p_period_minutes: minutes });
  if (error) return dbError(error);
  redirect(`/foaie/${data}`);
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
  refresh();
  return { ok: `${last} ${first} (#${nr}) a fost adăugat pe listă.` };
}
