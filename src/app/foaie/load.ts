import "server-only";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { SheetData } from "./use-sheet";

/** The sheet with its players and actions; 404 for people who may not keep it. */
export async function loadSheet(id: string): Promise<SheetData & { back: string }> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const [{ data: sheet }, { data: players }, { data: events }] = await Promise.all([
    supabase.from("scoresheets").select("*").eq("id", id).maybeSingle(),
    supabase.from("sheet_players").select("*").eq("sheet_id", id),
    supabase.from("sheet_events").select("*").eq("sheet_id", id).order("at"),
  ]);
  if (!sheet) notFound();
  return {
    sheet,
    players: players ?? [],
    events: events ?? [],
    back: sheet.game_id ? `/meci/${sheet.game_id}` : "/foaie-test",
  };
}
