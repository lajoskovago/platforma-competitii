"use server";

import { refresh } from "next/cache";
import { requireUserManager } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { ORG_ROLES, type OrganiserRole } from "@/lib/roles";
import { createSupabaseServer } from "@/lib/supabase/server";

// Rights are checked in the database (grant_organiser_role / revoke_organiser_role).

export async function grantRole(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUserManager();
  const userId = str(fd, "user_id");
  const organiser = str(fd, "organiser");
  const role = str(fd, "role") as OrganiserRole;
  if (!userId) return { error: "Alegeți persoana." };
  if (!ORG_ROLES.includes(role)) return { error: "Alegeți rolul." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("grant_organiser_role", {
    p_user: userId,
    p_organiser: organiser,
    p_role: role,
    p_city: role === "nominations_table" || role === "stream_editor" ? str(fd, "city") : "",
  });
  if (error) return dbError(error);
  refresh();
  return { ok: "Rolul a fost acordat." };
}

export async function revokeRole(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUserManager();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("revoke_organiser_role", { p_id: str(fd, "id") });
  if (error) return dbError(error);
  refresh();
  return { ok: "Rolul a fost retras." };
}
