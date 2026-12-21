import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site-url";
import { createSupabasePublic } from "@/lib/supabase/public";

/** Public pages for search engines: sections, championships, teams, news and games. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await siteOrigin();
  const supabase = createSupabasePublic();
  const since = new Date(new Date().getTime() - 400 * 86_400_000).toISOString();
  const [{ data: categories }, { data: teams }, { data: news }, { data: games }, { data: organisers }, { data: comps }, { data: clubs }] = await Promise.all([
    supabase.from("public_categories").select("category_code").neq("category_scope", "custom"),
    supabase.from("public_teams").select("team_id, club_id"),
    supabase.from("news").select("slug, updated_at").order("published_at", { ascending: false }).limit(1000),
    supabase.from("public_games").select("id, starts_at, is_done").gte("starts_at", since).order("starts_at").limit(10000),
    supabase.from("public_organisers").select("slug"),
    supabase.from("public_competitions").select("organiser_slug, slug"),
    supabase.from("public_clubs").select("id, slug, page_updated_at"),
  ]);

  const now = new Date();
  const page = (path: string, changeFrequency: "hourly" | "daily" | "weekly" | "monthly", priority: number) => ({
    url: `${origin}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });

  return [
    page("/", "hourly", 1),
    page("/program", "hourly", 0.9),
    page("/regional", "daily", 0.8),
    page("/campionatul-national", "daily", 0.8),
    page("/stiri", "daily", 0.7),
    page("/cluburi", "weekly", 0.6),
    page("/jocuri", "monthly", 0.4),
    page("/cauta", "monthly", 0.3),
    page("/termeni", "monthly", 0.1),
    page("/contact", "monthly", 0.3),
    page("/confidentialitate", "monthly", 0.1),
    ...[...new Set((categories ?? []).map((c) => c.category_code))].map((code) =>
      page(`/campionat/${encodeURIComponent(code)}`, "daily", 0.8),
    ),
    ...(organisers ?? []).map((o) => page(`/c/${o.slug}`, "weekly", 0.6)),
    ...(comps ?? []).map((c) => page(`/c/${c.organiser_slug}/${c.slug}`, "daily", 0.7)),
    ...(teams ?? []).map((t) => page(`/echipa/${t.team_id}`, "daily", 0.6)),
    ...(clubs ?? [])
      .filter((c) => c.slug && (c.page_updated_at || (teams ?? []).some((t) => t.club_id === c.id)))
      .map((c) => page(`/cluburi/${c.slug}`, "daily", 0.6)),
    ...(news ?? []).map((n) => ({
      url: `${origin}/stiri/${n.slug}`,
      lastModified: new Date(n.updated_at),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...(games ?? []).map((g) => ({
      url: `${origin}/joc/${g.id}`,
      lastModified: g.is_done ? new Date(g.starts_at) : now,
      changeFrequency: g.is_done ? ("monthly" as const) : ("daily" as const),
      priority: 0.5,
    })),
  ];
}
