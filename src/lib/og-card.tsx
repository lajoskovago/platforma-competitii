import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactNode } from "react";
import { ImageResponse } from "next/og";

/** Link previews (WhatsApp, Facebook): 1200×630 navy cards with the FiveCourt mark. */
export const OG_SIZE = { width: 1200, height: 630 };
export const NAVY = "#0A1628";
export const ORANGE = "#FF5E1A";

let markCache: string | null = null;
let fontCache: { name: string; data: Buffer; weight: 600 | 800; style: "normal" }[] | null = null;

/** The site's font (Plus Jakarta Sans, SIL Open Font License), with Romanian letters. */
async function fonts() {
  if (!fontCache) {
    const dir = path.join(process.cwd(), "src/assets/fonts");
    const [semi, extra] = await Promise.all([
      readFile(path.join(dir, "PlusJakartaSans-600.ttf")),
      readFile(path.join(dir, "PlusJakartaSans-800.ttf")),
    ]);
    fontCache = [
      { name: "Jakarta", data: semi, weight: 600, style: "normal" },
      { name: "Jakarta", data: extra, weight: 800, style: "normal" },
    ];
  }
  return fontCache;
}
async function markSrc() {
  if (!markCache) {
    const mark = await readFile(path.join(process.cwd(), "public/brand/icons/icon-512.png"));
    markCache = `data:image/png;base64,${mark.toString("base64")}`;
  }
  return markCache;
}

/** The card frame: logo row (with an optional label on the right), the content, an optional footer line. */
export async function ogCard({
  label,
  labelTone = "muted",
  children,
  footer,
  maxAge = 3600,
}: {
  label?: string;
  labelTone?: "muted" | "live" | "final";
  children: ReactNode;
  footer?: string;
  /** seconds the preview may be cached (short while a game is live) */
  maxAge?: number;
}) {
  const [mark, fontList] = await Promise.all([markSrc(), fonts()]);
  const pill =
    labelTone === "live"
      ? { background: ORANGE, color: "white" }
      : labelTone === "final"
        ? { background: "white", color: NAVY }
        : { background: "rgba(255,255,255,0.12)", color: "#CBD5E1" };
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: NAVY,
          color: "white",
          fontFamily: "Jakarta",
          fontWeight: 600,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered to an image, not a page */}
            <img src={mark} width={64} height={64} alt="" style={{ borderRadius: 14 }} />
            <div style={{ display: "flex", fontSize: 36, fontWeight: 800 }}>
              <span>Five</span>
              <span style={{ color: ORANGE }}>Court</span>
            </div>
          </div>
          {label && (
            <div style={{ display: "flex", borderRadius: 999, padding: "10px 24px", fontSize: 28, fontWeight: 800, ...pill }}>
              {label}
            </div>
          )}
        </div>
        {children}
        <div style={{ display: "flex", fontSize: 26, color: "#94A3B8", minHeight: 32 }}>{footer ?? ""}</div>
      </div>
    ),
    { ...OG_SIZE, fonts: fontList, headers: { "Cache-Control": `public, max-age=${maxAge}` } },
  );
}

/** Long names get smaller so two teams always fit. */
export function teamFontSize(name: string) {
  return name.length > 34 ? 40 : name.length > 24 ? 48 : 58;
}
