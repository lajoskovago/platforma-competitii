import { NewsCard } from "@/components/public/news-card";
import { APP_NAME } from "@/lib/brand";
import type { News } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

export const metadata = {
  title: `Știri – ${APP_NAME}`,
  description: "Noutăți din campionatele de baschet ale Regiunilor 5 și 6.",
};

/** All published news, newest first. */
export default async function NewsPage() {
  const supabase = createSupabasePublic();
  const { data } = await supabase.from("news").select("*").order("published_at", { ascending: false }).limit(100);
  const news = (data ?? []) as News[];

  return (
    <>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">Știri</h1>
      <p className="mt-1 text-sm text-slate-500">Noutăți din campionatele Regiunilor 5 și 6.</p>
      {news.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          Nu există știri publicate încă.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-3">
            <NewsCard item={news[0]} featured />
          </div>
          {news.slice(1).map((n) => (
            <NewsCard key={n.id} item={n} />
          ))}
        </div>
      )}
    </>
  );
}
