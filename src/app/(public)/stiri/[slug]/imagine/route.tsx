import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { createSupabasePublic } from "@/lib/supabase/public";

export const runtime = "nodejs";

/**
 * Link preview (Facebook, WhatsApp) for an article without its own photo:
 * navy card with the FiveCourt mark, the title and the tags. 1200×630.
 */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: item } = await createSupabasePublic().from("news").select("title, tags").eq("slug", slug).maybeSingle();
  const title = item?.title ?? "FiveCourt";
  const mark = await readFile(path.join(process.cwd(), "public/brand/icons/icon-512.png"));
  const markSrc = `data:image/png;base64,${mark.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "#0A1628",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered to an image, not a page */}
          <img src={markSrc} width={72} height={72} alt="" style={{ borderRadius: 16 }} />
          <div style={{ display: "flex", fontSize: 40, fontWeight: 800 }}>
            <span>Five</span>
            <span style={{ color: "#FF5E1A" }}>Court</span>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: title.length > 70 ? 52 : 64, fontWeight: 800, lineHeight: 1.12 }}>{title}</div>
        <div style={{ display: "flex", gap: 12, fontSize: 28, color: "#FF5E1A", fontWeight: 700 }}>
          {(item?.tags ?? []).slice(0, 4).map((t) => (
            <span key={t}>#{t}</span>
          ))}
          {!(item?.tags ?? []).length && <span>Știri</span>}
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
