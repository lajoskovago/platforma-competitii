import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { siteOrigin } from "@/lib/site-url";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { Screen } from "./screen";

export const metadata: Metadata = { title: "Arena · ecran", robots: { index: false } };

/**
 * The big screen in the gym. Public: the laptop connected to the arena screen needs no account;
 * the game is run from the phone remote. The address holds the session's random id.
 */
export default async function ArenaScreenPage({ params }: PageProps<"/arena/ecran/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: s } = await createSupabaseAdmin().from("arena_sessions").select("id, pin").eq("id", id).maybeSingle();
  if (!s) notFound();
  const url = `${await siteOrigin()}/arena/${s.pin}`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0A1628", light: "#FFFFFF" } });
  return <Screen sessionId={s.id} qrSvg={qr} />;
}
