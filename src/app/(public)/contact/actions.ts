"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { CONTACT_TOPICS, isContactTopic } from "@/lib/contact";
import { sendPush } from "@/lib/push";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const clip = (fd: FormData, k: string, max: number) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim().replace(/\s+\n/g, "\n").slice(0, max) : "";
};
const THANKS = "Mulțumim! Mesajul a fost trimis. Vă răspundem în 1–2 zile lucrătoare.";

/** Public contact form: anyone, no account needed. Inserted with the service key after spam checks. */
export async function sendContactMessage(_: ActionState, fd: FormData): Promise<ActionState> {
  // bots: the hidden field is filled, or the form is sent within 3 seconds of being shown
  if (clip(fd, "website", 200)) return { ok: THANKS };
  const shownAt = Number(fd.get("t"));
  if (Number.isFinite(shownAt) && Date.now() - shownAt < 3000) return { ok: THANKS };

  const topic = fd.get("topic");
  const name = clip(fd, "name", 120);
  const email = clip(fd, "email", 200).toLowerCase();
  const phone = clip(fd, "phone", 40) || null;
  const organisation = clip(fd, "organisation", 200) || null;
  const message = clip(fd, "message", 4000);
  if (!isContactTopic(topic)) return { error: "Alegeți subiectul mesajului." };
  if (name.length < 2) return { error: "Completați numele." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Adresa de email nu pare corectă." };
  if (message.length < 10) return { error: "Scrieți câteva cuvinte în mesaj (cel puțin 10 caractere)." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "").trim();
  const ipHash = ip ? createHash("sha256").update(`${ip}|${process.env.SUPABASE_SECRET_KEY ?? ""}`).digest("hex").slice(0, 32) : null;

  const admin = createSupabaseAdmin();
  // at most 5 messages an hour from the same connection
  if (ipHash) {
    const { count } = await admin
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
    if ((count ?? 0) >= 5) return { error: "Ați trimis deja mai multe mesaje. Încercați din nou peste o oră." };
  }

  const user = await getCurrentUser();
  const { error } = await admin.from("contact_messages").insert({
    topic,
    name,
    email,
    phone,
    organisation,
    message,
    user_id: user?.id ?? null,
    ip_hash: ipHash,
  });
  if (error) return { error: "Mesajul nu a putut fi trimis. Încercați din nou." };

  const { data: masters } = await admin.from("profiles").select("id").eq("role", "master_admin");
  await sendPush(
    (masters ?? []).map((m) => m.id),
    {
      title: `✉️ Contact: ${CONTACT_TOPICS[topic].short.replace(/^\S+\s/, "")}`,
      body: `${name}${organisation ? ` (${organisation})` : ""}: ${message.slice(0, 140)}`,
      url: "/admin/contact",
      tag: "contact",
    },
  );
  return { ok: THANKS };
}
