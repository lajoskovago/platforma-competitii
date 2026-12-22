import type { Metadata } from "next";
import QRCode from "qrcode";
import { getClub } from "@/app/(public)/cluburi/club-data";
import { clubLogoUrl } from "@/lib/public-site";
import { siteOrigin } from "@/lib/site-url";
import { Demo, type DemoBrand } from "./demo";

export const metadata: Metadata = { title: "Arena · test ecran", robots: { index: false } };

/**
 * Test page for the arena's video operator: every screen of a game with sample data, on a loop,
 * so the layout can be checked on the cube (or the projector) before game day. No game, no account.
 * /arena/ecran/test?mod=cub forces the cube layout, ?mod=lat the wide one; ?club=<slug> shows a club's
 * logo, colours and (Sport style) fonts, e.g. /arena/ecran/test?club=csm-oradea.
 */
export default async function ArenaScreenTest({ searchParams }: PageProps<"/arena/ecran/test">) {
  const slug = (await searchParams).club;
  const club = typeof slug === "string" ? await getClub(slug) : null;
  const brand: DemoBrand | null = club
    ? {
        club: club.name ?? "",
        clubLogo: clubLogoUrl(club.logo_path),
        clubColor: club.color_primary,
        clubAccent: club.color_accent,
        clubSport: club.page_style === "sport",
        title: `Quiz-ul fanilor ${club.name ?? ""}`.trim(),
      }
    : null;
  const qr = await QRCode.toString(`${await siteOrigin()}/arena`, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0A1628", light: "#FFFFFF" },
  });
  return <Demo qrSvg={qr} brand={brand} />;
}
