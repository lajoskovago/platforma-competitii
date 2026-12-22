import type { Metadata } from "next";
import QRCode from "qrcode";
import { siteOrigin } from "@/lib/site-url";
import { Demo } from "./demo";

export const metadata: Metadata = { title: "Arena · test ecran", robots: { index: false } };

/**
 * Test page for the arena's video operator: every screen of a game with sample data, on a loop,
 * so the layout can be checked on the cube (or the projector) before game day. No game, no account.
 * /arena/ecran/test?mod=cub forces the cube layout, ?mod=lat the wide one.
 */
export default async function ArenaScreenTest() {
  const qr = await QRCode.toString(`${await siteOrigin()}/arena`, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0A1628", light: "#FFFFFF" },
  });
  return <Demo qrSvg={qr} />;
}
