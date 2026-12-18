import { ogCard } from "@/lib/og-card";
import { createSupabasePublic } from "@/lib/supabase/public";

export const runtime = "nodejs";

/** Link preview (Facebook, WhatsApp) for an article without its own photo: the title and the tags. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: item } = await createSupabasePublic().from("news").select("title, tags").eq("slug", slug).maybeSingle();
  const title = item?.title ?? "FiveCourt";
  return ogCard({
    label: "Știri",
    footer: (item?.tags ?? []).slice(0, 4).map((t) => `#${t}`).join("  "),
    children: (
      <div style={{ display: "flex", fontSize: title.length > 70 ? 54 : 66, fontWeight: 800, lineHeight: 1.12 }}>{title}</div>
    ),
  });
}
