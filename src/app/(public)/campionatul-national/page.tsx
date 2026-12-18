import { ChampionshipSwitch } from "@/components/public/site-nav";
import { RelatedNews } from "@/components/public/related-news";
import { GameGrid } from "@/components/public/game-card";
import { ChipLinks, SiteSection } from "@/components/public/tabs";
import { upcomingCutoff } from "@/lib/format";
import { getLiveScores, type PublicGame } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

export const metadata = {
  title: `Campionatul Național`,
  description: "Programul și rezultatele echipelor de pe platformă în Campionatul Național de baschet.",
};

/** National championship games of the platform's teams: next games and results, by category. */
export default async function NationalPage({ searchParams }: PageProps<"/campionatul-national">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const supabase = createSupabasePublic();
  const live = await getLiveScores();
  const { data } = await supabase.from("public_games").select("*").eq("competition", "national").order("starts_at").limit(2000);
  const all = (data ?? []) as PublicGame[];

  const categories = [...new Map(all.map((g) => [g.category_code!, g] as const)).values()].sort(
    (a, b) => (a.category_sort ?? 0) - (b.category_sort ?? 0),
  );
  const cat = categories.some((c) => c.category_code === sp.cat?.toUpperCase()) ? sp.cat!.toUpperCase() : "";
  const games = cat ? all.filter((g) => g.category_code === cat) : all;
  const cutoff = new Date(upcomingCutoff()).toISOString();
  const upcoming = games.filter((g) => !g.is_done && g.starts_at! >= cutoff);
  const results = games.filter((g) => g.is_done).reverse();
  const { data: catRow } = cat
    ? await supabase
        .from("public_categories")
        .select("category_id")
        .eq("category_code", cat)
        .eq("category_scope", "national")
        .limit(1)
        .maybeSingle()
    : { data: null };
  const catId = catRow?.category_id ?? null;
  const title = cat ? categories.find((c) => c.category_code === cat)!.category_name : null;

  return (
    <>
      <ChampionshipSwitch active="national" />
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-live-600">Campionatul Național</p>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">{title ?? "Toate categoriile"}</h1>
      <p className="mt-1 text-sm text-slate-500">Meciurile echipelor de pe platformă în competițiile naționale.</p>

      {categories.length > 0 && (
        <div className="mt-5">
          <ChipLinks
            active={cat}
            items={[
              { key: "", label: "Toate", href: "/campionatul-national" },
              ...categories.map((c) => ({
                key: c.category_code!,
                label: c.category_name!,
                href: `/campionatul-national?cat=${c.category_code}`,
              })),
            ]}
          />
        </div>
      )}

      <SiteSection title="Următoarele meciuri">
        <GameGrid games={upcoming} byDay showCategory={!cat} live={live} empty="Nu sunt meciuri programate." />
      </SiteSection>

      <SiteSection title="Rezultate">
        <GameGrid games={results} showCategory={!cat} live={live} empty="Niciun rezultat încă." />
      </SiteSection>
      {catId && <RelatedNews categoryId={catId} />}
    </>
  );
}
