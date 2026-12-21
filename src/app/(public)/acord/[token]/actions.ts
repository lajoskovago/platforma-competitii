"use server";

import { redirect } from "next/navigation";
import { str, type ActionState } from "@/lib/action-state";
import { CONSENT_VERSION } from "@/lib/legal";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/** A parent signs the agreement from the link the coach sent (no account; the token is the permission). */
export async function signConsentByLink(_: ActionState, fd: FormData): Promise<ActionState> {
  const token = str(fd, "token");
  const signerName = str(fd, "signer_name");
  const relationship = str(fd, "relationship");
  const phone = str(fd, "signer_phone");
  const image = str(fd, "image");
  if (signerName.length < 3) return { error: "Completați numele celui care semnează." };
  if (!["parent", "guardian", "player"].includes(relationship)) return { error: "Alegeți cine semnează." };
  if (fd.get("agree") !== "on" || fd.get("health") !== "on") return { error: "Bifați ambele acorduri." };
  if (!image.startsWith("data:image/png;base64,") || image.length > 290_000) return { error: "Semnați în chenar." };

  const admin = createSupabaseAdmin();
  const { data: link } = await admin
    .from("consent_links")
    .select("token, player_id, created_by, expires_at, used_at")
    .eq("token", token)
    .maybeSingle();
  if (!link || link.used_at || new Date(link.expires_at) < new Date()) {
    return { error: "Linkul nu mai este valabil. Cereți antrenorului un link nou." };
  }
  const { error } = await admin.from("player_consents").insert({
    player_id: link.player_id,
    signer_name: signerName,
    relationship,
    signer_phone: phone || null,
    version: CONSENT_VERSION,
    image,
    collected_by: link.created_by,
  });
  if (error) return { error: "Acordul nu a putut fi salvat. Încercați din nou." };
  await admin.from("consent_links").update({ used_at: new Date().toISOString() }).eq("token", token);
  redirect(`/acord/${token}?semnat=1`);
}
