import { NextResponse } from "next/server";
import { clubIconUrl, clubShortName } from "@/lib/club-app";
import { clubTheme } from "@/lib/club-media";
import { getClub } from "../../club-data";

/** The club's own installable app: its name, colour and logo, and it opens on the club page. */
export async function GET(_request: Request, { params }: RouteContext<"/cluburi/[slug]/app.webmanifest">) {
  const club = await getClub((await params).slug);
  if (!club?.slug || !club.name) return new NextResponse("Not found", { status: 404 });
  const theme = clubTheme(club);
  const home = `/cluburi/${club.slug}`;
  const manifest = {
    id: home,
    name: club.name,
    short_name: clubShortName(club.name),
    description: `${club.name}: noutăți, meciuri, rezultate și poze. Pe FiveCourt.`,
    start_url: `${home}?app=1`,
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: theme.primary,
    lang: "ro",
    icons: [
      { src: clubIconUrl(club, 192), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: clubIconUrl(club, 512), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: clubIconUrl(club, 512, true), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return NextResponse.json(manifest, {
    headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=300" },
  });
}
