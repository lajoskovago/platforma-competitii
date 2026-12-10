import { GameGrid } from "@/components/public/game-card";
import { ChipLinks, SiteSection } from "@/components/public/tabs";
import { APP_NAME } from "@/lib/brand";
import { upcomingCutoff } from "@/lib/format";
import type { PublicGame } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

export const metadata = {
  title: `Campionatul Național – ${APP_NAME}`,
  description: "Programul și rezultatele echipelor din Regiunile 5 și 6 în Campionatul Național de baschet.",
};

/** National championship games of the SR5 / SR6 teams: next games and results, by category. */
export default async function NationalPage({ searchParams }: PageProps<"/campionatul-national">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const supabase = createSupabasePublic();
  const { data } = await supabase.from("public_games").select("*").eq("category_scope", "national").order("starts_at").limit(2000);
  const all = (data ?? []) as PublicGame[];

  const categories = [...new Map(all.map((g) => [g.category_code!, g] as const)).values()].sort(
    (a, b) => (a.category_sort ?? 0) - (b.category_sort ?? 0),
  );
  const cat = categories.some((c) => c.category_code === sp.cat?.toUpperCase()) ? sp.cat!.toUpperCase() : "";
  const games = cat ? all.filter((g) => g.category_code === cat) : all;
  const cutoff = new Date(upcomingCutoff()).toISOString();
  const upcoming = games.filter((g) => !g.is_done && g.starts_at! >= cutoff);
  const results = games.filter((g) => g.is_done).reverse();
  const title = cat ? categories.find((c) => c.category_code === cat)!.category_name : null;

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sky-700">Campionatul Național</p>
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{title ?? "Echipele din SR5 și SR6"}</h1>
      <p className="mt-1 text-sm text-slate-500">Meciurile echipelor din Regiunile 5 și 6 în competițiile naționale.</p>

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
        <GameGrid games={upcoming} byDay showCategory={!cat} empty="Nu sunt meciuri programate." />
      </SiteSection>

      <SiteSection title="Rezultate">
        <GameGrid games={results} showCategory={!cat} empty="Niciun rezultat încă." />
      </SiteSection>
    </>
  );
}
