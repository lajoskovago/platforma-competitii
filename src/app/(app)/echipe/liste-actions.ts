"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { parseRosterForm } from "@/lib/players";
import { getNames } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

/** Game details typed in by the coach (the game is not on the platform). */
function details(fd: FormData) {
  const opponent = str(fd, "opponent");
  const game_date = str(fd, "game_date");
  const game_time = str(fd, "game_time");
  if (!opponent) return { error: "Completați adversarul." };
  if (!DAY_RE.test(game_date)) return { error: "Completați data meciului." };
  if (game_time && !TIME_RE.test(game_time)) return { error: "Ora nu este validă." };
  return {
    row: {
      opponent,
      game_date,
      game_time: game_time || null,
      competition: str(fd, "competition") || null,
      place: str(fd, "place") || null,
    },
  };
}

/**
 * New list for a game that is not on the platform. With "copy" ticked, the players, numbers,
 * captain and coaches of the team's latest list are copied in, ready to adjust.
 */
export async function createTeamList(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const teamId = str(fd, "team_id");
  const d = details(fd);
  if ("error" in d) return d;
  const supabase = await createSupabaseServer();

  const { data: last } = await supabase
    .from("team_lists")
    .select("id, head_coach, assistant_coach, team_list_players(player_id, jersey_number, is_captain)")
    .eq("team_id", teamId)
    .order("game_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const copy = fd.get("copy") === "on" && !!last;

  let headCoach = copy ? last.head_coach : null;
  if (!copy) {
    const { data: coaches } = await supabase.from("team_coaches").select("user_id").eq("team_id", teamId).limit(1);
    if (coaches?.length) headCoach = (await getNames([coaches[0].user_id])).get(coaches[0].user_id) ?? null;
  }

  const { data: list, error } = await supabase
    .from("team_lists")
    .insert({ team_id: teamId, ...d.row, head_coach: headCoach, assistant_coach: copy ? last.assistant_coach : null })
    .select("id")
    .single();
  if (error) return dbError(error);
  if (copy && last.team_list_players.length) {
    const { error: e2 } = await supabase.rpc("save_team_list_players", { p_list_id: list.id, p_players: last.team_list_players });
    if (e2) return dbError(e2);
  }
  redirect(`/echipe/${teamId}/liste/${list.id}`);
}

export async function updateTeamListDetails(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const d = details(fd);
  if ("error" in d) return d;
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("team_lists").update(d.row).eq("id", str(fd, "list_id"));
  if (error) return dbError(error);
  refresh();
  return { ok: "Detaliile meciului au fost salvate." };
}

/** Players, numbers, captain and coaches of a list (RosterEditor, without the starting five). */
export async function saveTeamListRoster(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = parseRosterForm(fd);
  if ("error" in parsed) return parsed;
  const listId = str(fd, "list_id");
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("save_team_list_players", {
    p_list_id: listId,
    p_players: parsed.rows.map(({ player_id, jersey_number, is_captain }) => ({ player_id, jersey_number, is_captain })),
  });
  if (error) return dbError(error);
  const { error: e2 } = await supabase
    .from("team_lists")
    .update({ head_coach: str(fd, "head_coach") || null, assistant_coach: str(fd, "assistant_coach") || null })
    .eq("id", listId);
  if (e2) return dbError(e2);
  refresh();
  return { ok: parsed.rows.length ? `Lista a fost salvată: ${parsed.rows.length} jucători.` : "Lista a fost golită." };
}

export async function deleteTeamList(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("team_lists").delete().eq("id", str(fd, "list_id"));
  if (error) return dbError(error);
  redirect(`/echipe/${str(fd, "team_id")}/liste`);
}
