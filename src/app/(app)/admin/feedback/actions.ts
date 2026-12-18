"use server";

import { revalidatePath } from "next/cache";
import { isImpersonating } from "@/lib/impersonation";
import { requireUser } from "@/lib/auth";
import { sendPush } from "@/lib/push";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

export type FeedbackState = { ok?: boolean; error?: string };

const clip = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** "Ceva nu merge" / "Am o idee" from any page; the page and device come from the browser. */
export async function sendFeedback(_: FeedbackState, fd: FormData): Promise<FeedbackState> {
  const user = await requireUser();
  const kind = fd.get("kind") === "idea" ? "idea" : "bug";
  const message = clip(fd.get("message"), 2000);
  if (message.length < 3) return { error: "Scrieți câteva cuvinte despre ce s-a întâmplat." };
  if (await isImpersonating()) return { error: "În modul suport nu se trimite feedback în numele utilizatorului." };

  const supabase = await createSupabaseServer();
  // at most 10 messages an hour per person
  const { count } = await supabase
    .from("feedback")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", new Date(new Date().getTime() - 3_600_000).toISOString());
  if ((count ?? 0) >= 10) return { error: "Ați trimis multe mesaje în ultima oră. Încercați puțin mai târziu." };

  const { error } = await supabase.from("feedback").insert({
    user_id: user.id,
    kind,
    message,
    page: clip(fd.get("page"), 300) || null,
    device: clip(fd.get("device"), 500) || null,
  });
  if (error) return { error: "Mesajul nu a putut fi trimis. Încercați din nou." };

  const admin = createSupabaseAdmin();
  const { data: masters } = await admin.from("profiles").select("id").eq("role", "master_admin");
  await sendPush(
    (masters ?? []).map((m) => m.id).filter((id) => id !== user.id),
    {
      title: kind === "bug" ? "🐞 Ceva nu merge" : "💡 O idee nouă",
      body: `${user.fullName || user.email}: ${message.slice(0, 140)}`,
      url: "/admin/feedback",
      tag: "feedback",
    },
  );
  revalidatePath("/admin/feedback");
  return { ok: true };
}

/** Owner: mark as resolved (or reopen). */
export async function toggleFeedback(fd: FormData) {
  const user = await requireUser();
  if (!user.isMaster) return;
  const id = clip(fd.get("id"), 40);
  const resolve = fd.get("resolve") === "1";
  const supabase = await createSupabaseServer();
  await supabase
    .from("feedback")
    .update(resolve ? { resolved_at: new Date().toISOString(), resolved_by: user.id } : { resolved_at: null, resolved_by: null })
    .eq("id", id);
  revalidatePath("/admin/feedback");
}
