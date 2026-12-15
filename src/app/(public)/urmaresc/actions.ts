"use server";

import { sendToDevices } from "@/lib/push";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/**
 * Public (no account): a device follows teams and gets push notifications about their games.
 * The push subscription endpoint identifies the device; only the server reads the table.
 */

type Sub = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TEAMS = 30;

function validEndpoint(e: unknown): e is string {
  if (typeof e !== "string" || e.length > 1000 || !e.startsWith("https://")) return false;
  try {
    new URL(e);
    return true;
  } catch {
    return false;
  }
}

/** Teams followed by this device (empty when it follows none). */
export async function getFollows(endpoint: string): Promise<string[]> {
  if (!validEndpoint(endpoint)) return [];
  const { data } = await createSupabaseAdmin().from("team_follows").select("team_ids").eq("endpoint", endpoint).maybeSingle();
  return data?.team_ids ?? [];
}

/** Saves the full list of teams this device follows (empty list = stop all notifications). */
export async function saveFollows(sub: Sub, teamIds: string[], userAgent: string): Promise<{ ok: true; teamIds: string[] } | { error: string }> {
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh ?? "";
  const auth = sub?.keys?.auth ?? "";
  if (!validEndpoint(endpoint) || !p256dh || p256dh.length > 200 || !auth || auth.length > 100) {
    return { error: "Notificările nu au putut fi pornite pe acest dispozitiv." };
  }
  const ids = [...new Set((teamIds ?? []).filter((t) => typeof t === "string" && UUID.test(t)))];
  if (ids.length > MAX_TEAMS) return { error: `Puteți urmări cel mult ${MAX_TEAMS} de echipe.` };
  const admin = createSupabaseAdmin();

  if (!ids.length) {
    await admin.from("team_follows").delete().eq("endpoint", endpoint);
    return { ok: true, teamIds: [] };
  }
  // only teams shown on the public site
  const { data: known } = await admin.from("public_teams").select("team_id, team_name").in("team_id", ids);
  const valid = (known ?? []).map((t) => t.team_id);
  if (!valid.length) return { error: "Echipa nu a fost găsită." };

  const { data: before } = await admin.from("team_follows").select("team_ids").eq("endpoint", endpoint).maybeSingle();
  const { error } = await admin.from("team_follows").upsert(
    { endpoint, p256dh, auth, team_ids: valid, user_agent: (userAgent || "").slice(0, 300), updated_at: new Date().toISOString() },
    { onConflict: "endpoint" },
  );
  if (error) {
    console.error("[fans] save follows", error.message);
    return { error: "Nu s-a putut salva. Încercați din nou." };
  }

  // confirmation for each newly followed team, so the person sees notifications work
  const added = (known ?? []).filter((t) => !(before?.team_ids ?? []).includes(t.team_id));
  if (added.length) {
    await sendToDevices([{ endpoint, p256dh, auth }], {
      title: "⭐ Notificări pornite",
      body: `${added.map((t) => t.team_name).join(", ")}: veți primi o notificare cu o zi înainte de meci, la începutul meciului, la final și dacă se schimbă programul.`,
      url: "/urmaresc",
      tag: "fan-welcome",
    });
  }
  return { ok: true, teamIds: valid };
}
