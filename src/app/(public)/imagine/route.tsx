import { APP_TAGLINE } from "@/lib/brand";
import { ORANGE, ogCard } from "@/lib/og-card";

export const runtime = "nodejs";

/** Default link preview of the site (home page, program, championships…). */
export async function GET() {
  return ogCard({
    footer: "Program · Rezultate · Clasamente · Scor live",
    maxAge: 86400,
    children: (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02 }}>Tot baschetul,</div>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02, color: ORANGE }}>într-un loc.</div>
        <div style={{ display: "flex", fontSize: 34, color: "#CBD5E1" }}>{APP_TAGLINE}</div>
      </div>
    ),
  });
}
