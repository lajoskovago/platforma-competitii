import { NewsCard } from "@/components/public/news-card";
import { SiteSection } from "@/components/public/tabs";
import type { News } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

/** Latest published news linked to a championship (category) or a team. Nothing when there are none. */
export async function RelatedNews({ categoryId, teamId }: { categoryId?: string | null; teamId?: string | null }) {
  if (!categoryId && !teamId) return null;
  let q = createSupabasePublic().from("news").select("*").order("published_at", { ascending: false }).limit(3);
  q = teamId ? q.contains("team_ids", [teamId]) : q.contains("category_ids", [categoryId!]);
  const { data } = await q;
  const news = (data ?? []) as News[];
  if (!news.length) return null;
  return (
    <SiteSection title="Știri" link={{ href: "/stiri", label: "Toate știrile" }}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {news.map((n) => (
          <NewsCard key={n.id} item={n} compact />
        ))}
      </div>
    </SiteSection>
  );
}
