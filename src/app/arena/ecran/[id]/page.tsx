import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { siteOrigin } from "@/lib/site-url";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Screen } from "./screen";

export const metadata: Metadata = { title: "Arena · ecran", robots: { index: false } };

/** The big screen in the gym (laptop connected to the arena screen). */
export default async function ArenaScreenPage({ params }: PageProps<"/arena/ecran/[id]">) {
  await requireUser();
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const { data: s } = await supabase.from("arena_sessions").select("id, pin").eq("id", id).maybeSingle();
  if (!s) notFound();
  const url = `${await siteOrigin()}/arena/${s.pin}`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0A1628", light: "#FFFFFF" } });
  return <Screen sessionId={s.id} qrSvg={qr} />;
}
