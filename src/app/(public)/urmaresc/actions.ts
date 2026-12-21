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

const MAX_CLUBS = 10;

/** Teams and clubs followed by this device (empty when it follows none). */
export async function getFollows(endpoint: string): Promise<{ teamIds: string[]; clubIds: string[] }> {
  if (!validEndpoint(endpoint)) return { teamIds: [], clubIds: [] };
  const { data } = await createSupabaseAdmin().from("team_follows").select("team_ids, club_ids").eq("endpoint", endpoint).maybeSingle();
  return { teamIds: data?.team_ids ?? [], clubIds: data?.club_ids ?? [] };
}

/** Saves the full lists of teams and clubs this device follows (both empty = stop all notifications). */
export async function saveFollows(
  sub: Sub,
  teamIds: string[],
  userAgent: string,
  clubIds: string[] = [],
): Promise<{ ok: true; teamIds: string[]; clubIds: string[] } | { error: string }> {
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh ?? "";
  const auth = sub?.keys?.auth ?? "";
  if (!validEndpoint(endpoint) || !p256dh || p256dh.length > 200 || !auth || auth.length > 100) {
    return { error: "Notificările nu au putut fi pornite pe acest dispozitiv." };
  }
  const ids = [...new Set((teamIds ?? []).filter((t) => typeof t === "string" && UUID.test(t)))];
  if (ids.length > MAX_TEAMS) return { error: `Puteți urmări cel mult ${MAX_TEAMS} de echipe.` };
  const cids = [...new Set((clubIds ?? []).filter((t) => typeof t === "string" && UUID.test(t)))];
  if (cids.length > MAX_CLUBS) return { error: `Puteți urmări cel mult ${MAX_CLUBS} cluburi.` };
  const admin = createSupabaseAdmin();

  if (!ids.length && !cids.length) {
    await admin.from("team_follows").delete().eq("endpoint", endpoint);
    return { ok: true, teamIds: [], clubIds: [] };
  }
  // only teams and clubs shown on the public site
  const [{ data: known }, { data: knownClubs }] = await Promise.all([
    ids.length ? admin.from("public_teams").select("team_id, team_name").in("team_id", ids) : Promise.resolve({ data: [] }),
    cids.length ? admin.from("public_clubs").select("id, name").in("id", cids) : Promise.resolve({ data: [] }),
  ]);
  const valid = (known ?? []).map((t) => t.team_id);
  const validClubs = (knownClubs ?? []).flatMap((c) => (c.id ? [c.id] : []));
  if (!valid.length && !validClubs.length) return { error: ids.length ? "Echipa nu a fost găsită." : "Clubul nu a fost găsit." };

  const { data: before } = await admin.from("team_follows").select("team_ids, club_ids").eq("endpoint", endpoint).maybeSingle();
  const { error } = await admin.from("team_follows").upsert(
    {
      endpoint,
      p256dh,
      auth,
      team_ids: valid,
      club_ids: validClubs,
      user_agent: (userAgent || "").slice(0, 300),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (error) {
    console.error("[fans] save follows", error.message);
    return { error: "Nu s-a putut salva. Încercați din nou." };
  }

  // confirmation for each newly followed team or club, so the person sees notifications work
  const added = (known ?? []).filter((t) => !(before?.team_ids ?? []).includes(t.team_id));
  const addedClubs = (knownClubs ?? []).filter((c) => c.id && !(before?.club_ids ?? []).includes(c.id));
  if (added.length) {
    await sendToDevices([{ endpoint, p256dh, auth }], {
      title: "⭐ Notificări pornite",
      body: `${added.map((t) => t.team_name).join(", ")}: veți primi o notificare cu o zi înainte de meci, la începutul meciului, la final și dacă se schimbă programul.`,
      url: "/urmaresc",
      tag: "fan-welcome",
    });
  } else if (addedClubs.length) {
    await sendToDevices([{ endpoint, p256dh, auth }], {
      title: "⭐ Notificări pornite",
      body: `${addedClubs.map((c) => c.name).join(", ")}: veți primi noutățile clubului și notificări despre meciurile tuturor echipelor lui.`,
      url: "/urmaresc",
      tag: "fan-welcome",
    });
  }
  return { ok: true, teamIds: valid, clubIds: validClubs };
}
