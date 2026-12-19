"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { parseRosterForm } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Save a team's list for one game: the players picked, their numbers, the captain and the coaches. */
export async function saveRoster(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = parseRosterForm(fd);
  if ("error" in parsed) return parsed;
  const { rows, starters } = parsed;

  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("save_game_roster", {
    p_game_id: str(fd, "game_id"),
    p_team_id: str(fd, "team_id"),
    p_players: rows,
    p_head_coach: str(fd, "head_coach"),
    p_assistant_coach: str(fd, "assistant_coach"),
  });
  if (error) return dbError(error);
  refresh();
  if (!rows.length) return { ok: "Lista a fost golită." };
  return {
    ok:
      starters === 5
        ? `Lista a fost salvată: ${rows.length} jucători, cu cei 5 de start.`
        : `Lista a fost salvată: ${rows.length} jucători. Alegeți și cei 5 de start (acum ${starters}/5) înainte de meci.`,
  };
}

/** The coach confirms the saved list (players, numbers, captain, starting five, coaches) by signing it. */
export async function signGameRoster(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const image = str(fd, "image");
  if (!image.startsWith("data:image/png;base64,")) return { error: "Desenați semnătura înainte de a confirma." };
  if (image.length > 290_000) return { error: "Semnătura este prea mare. Ștergeți și semnați din nou." };
  const gameId = str(fd, "game_id");
  const teamId = str(fd, "team_id");
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("sign_game_roster", { p_game_id: gameId, p_team_id: teamId, p_image: image });
  if (error) return dbError(error);
  redirect(`/meci/${gameId}/jucatori/${teamId}?semnat=1`);
}
