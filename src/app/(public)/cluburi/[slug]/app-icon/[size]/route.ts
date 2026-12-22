import sharp from "sharp";
import { clubTheme } from "@/lib/club-media";
import { clubLogoUrl } from "@/lib/public-site";
import { getClub } from "../../../club-data";

const SIZES = new Set([180, 192, 512]);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Home-screen icon of a club's app: its logo on white, or its initials on its colour. */
export async function GET(request: Request, { params }: RouteContext<"/cluburi/[slug]/app-icon/[size]">) {
  const { slug, size: raw } = await params;
  const size = Number(raw);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const club = await getClub(slug);
  if (!club?.name) return new Response("Not found", { status: 404 });
  const maskable = new URL(request.url).searchParams.get("m") === "1";
  const theme = clubTheme(club);

  let png: Buffer | null = null;
  const logo = clubLogoUrl(club.logo_path);
  if (logo) {
    try {
      const res = await fetch(logo, { cache: "force-cache" });
      if (res.ok) {
        // maskable icons are cropped to a circle by Android: keep the logo inside the middle 60 %
        const inner = Math.round(size * (maskable ? 0.6 : 0.8));
        const resized = await sharp(Buffer.from(await res.arrayBuffer()))
          .resize(inner, inner, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
          .png()
          .toBuffer();
        png = await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
          .composite([{ input: resized, gravity: "center" }])
          .png()
          .toBuffer();
      }
    } catch {
      png = null;
    }
  }
  if (!png) {
    const initials = esc(
      club.name
        .replace(/[^\p{L}\p{N} ]/gu, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2 || /^\p{Lu}/u.test(w))
        .slice(-2)
        .map((w) => w[0]!.toUpperCase())
        .join("") || club.name.slice(0, 2).toUpperCase(),
    );
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <rect width="100%" height="100%" fill="${theme.primary}"/>
      <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="${Math.round(size * (maskable ? 0.3 : 0.38))}" fill="${theme.text}">${initials}</text>
      <rect x="0" y="${Math.round(size * 0.88)}" width="100%" height="${Math.round(size * 0.12)}" fill="${theme.accent}"/>
    </svg>`;
    png = await sharp(Buffer.from(svg)).png().toBuffer();
  }
  return new Response(new Uint8Array(png), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
