"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Owner: mark a contact message as answered (or reopen it). */
export async function toggleContactMessage(fd: FormData) {
  const user = await requireUser();
  if (!user.isMaster) return;
  const id = String(fd.get("id") ?? "").slice(0, 40);
  const answered = fd.get("answered") === "1";
  const supabase = await createSupabaseServer();
  await supabase
    .from("contact_messages")
    .update(answered ? { answered_at: new Date().toISOString(), answered_by: user.id } : { answered_at: null, answered_by: null })
    .eq("id", id);
  revalidatePath("/admin/contact");
}
