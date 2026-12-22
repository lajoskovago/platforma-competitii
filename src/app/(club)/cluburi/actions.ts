"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { sendPush } from "@/lib/push";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/** Anyone can flag a club post; the owner gets a push and decides whether to hide it. */
export async function reportClubPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const postId = String(fd.get("post_id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 1000);
  if (!/^[0-9a-f-]{36}$/i.test(postId)) return { error: "Postarea nu a fost găsită." };
  if (reason.length < 3) return { error: "Spuneți-ne pe scurt ce nu este în regulă." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "").trim();
  const ipHash = ip ? createHash("sha256").update(`${ip}|${process.env.SUPABASE_SECRET_KEY ?? ""}`).digest("hex").slice(0, 32) : null;
  const admin = createSupabaseAdmin();
  if (ipHash) {
    const { count } = await admin
      .from("club_post_reports")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
    if ((count ?? 0) >= 5) return { error: "Ați trimis deja mai multe semnalări. Încercați din nou peste o oră." };
  }
  const { data: post } = await admin.from("club_posts").select("id, title, report_count, club:clubs(name)").eq("id", postId).maybeSingle();
  if (!post) return { error: "Postarea nu a fost găsită." };
  const user = await getCurrentUser();
  const { error } = await admin.from("club_post_reports").insert({ post_id: post.id, reason, ip_hash: ipHash, user_id: user?.id ?? null });
  if (error) return { error: "Semnalarea nu a putut fi trimisă." };
  await admin.from("club_posts").update({ report_count: post.report_count + 1 }).eq("id", post.id);

  const { data: masters } = await admin.from("profiles").select("id").eq("role", "master_admin");
  await sendPush(
    (masters ?? []).map((m) => m.id),
    { title: `🚩 Postare semnalată: ${post.club?.name ?? ""}`, body: `${post.title} · ${reason.slice(0, 120)}`, url: "/admin/postari-cluburi", tag: "club-report" },
  );
  return { ok: "Mulțumim! Am primit semnalarea și o verificăm." };
}
