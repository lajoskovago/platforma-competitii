"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { JERSEY_RE, MAX_ROSTER } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Save a team's list for one game: the players picked, their numbers, the captain and the coaches. */
export async function saveRoster(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const gameId = str(fd, "game_id");
  const teamId = str(fd, "team_id");
  const picked = [...new Set(fd.getAll("pick").map(String))];
  const captain = str(fd, "captain");
  const starters = new Set(fd.getAll("starter").map(String).filter((id) => picked.includes(id)));

  if (picked.length > MAX_ROSTER) return { error: `Cel mult ${MAX_ROSTER} jucători pe foaia de joc (ați ales ${picked.length}).` };
  const rows = picked.map((id) => ({
    player_id: id,
    jersey_number: str(fd, `nr__${id}`),
    is_captain: id === captain,
    is_starter: starters.has(id),
  }));
  if (starters.size > 5) return { error: "Cel mult 5 jucători de start." };
  const missing = rows.filter((r) => !JERSEY_RE.test(r.jersey_number)).length;
  if (missing) return { error: `Completați numărul de tricou (0–99 sau 00) pentru toți jucătorii aleși (${missing} lipsă).` };
  const seen = new Map<string, number>();
  for (const r of rows) seen.set(r.jersey_number, (seen.get(r.jersey_number) ?? 0) + 1);
  const dup = [...seen].filter(([, n]) => n > 1).map(([nr]) => nr);
  if (dup.length) return { error: `Același număr la mai mulți jucători: ${dup.join(", ")}.` };
  if (picked.length && !rows.some((r) => r.is_captain)) return { error: "Alegeți căpitanul echipei." };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("save_game_roster", {
    p_game_id: gameId,
    p_team_id: teamId,
    p_players: rows,
    p_head_coach: str(fd, "head_coach"),
    p_assistant_coach: str(fd, "assistant_coach"),
  });
  if (error) return dbError(error);
  refresh();
  if (!picked.length) return { ok: "Lista a fost golită." };
  return {
    ok:
      starters.size === 5
        ? `Lista a fost salvată: ${picked.length} jucători, cu cei 5 de start.`
        : `Lista a fost salvată: ${picked.length} jucători. Alegeți și cei 5 de start (acum ${starters.size}/5) înainte de meci.`,
  };
}
