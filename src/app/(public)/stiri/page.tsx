import Link from "next/link";
import { NewsCard } from "@/components/public/news-card";
import { ChipLinks } from "@/components/public/tabs";
import { tagKey } from "@/lib/news-tags";
import type { News } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

export const metadata = {
  title: `Știri`,
  description: "Noutăți din campionatele de baschet: anunțuri, programe, rezultate.",
};

/** Published news, newest first; filters by organiser and by tag. */
export default async function NewsPage({ searchParams }: PageProps<"/stiri">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const org = sp.org ?? "";
  const tag = sp.eticheta ?? "";
  const supabase = createSupabasePublic();

  const [{ data: organisers }, { data: tagRows }] = await Promise.all([
    supabase.from("organisers").select("code, name").order("kind", { ascending: false }).order("code"),
    supabase.rpc("news_tag_counts"),
  ]);
  let q = supabase.from("news").select("*").order("published_at", { ascending: false }).limit(100);
  if (org) q = q.eq("organiser", org);
  if (tag) q = q.contains("tags", [tag]);
  const { data } = await q;
  const news = (data ?? []) as News[];

  const href = (over: { org?: string; tag?: string }) => {
    const p = new URLSearchParams();
    const o = over.org ?? org;
    const t = over.tag ?? tag;
    if (o) p.set("org", o);
    if (t) p.set("eticheta", t);
    const s = p.toString();
    return s ? `/stiri?${s}` : "/stiri";
  };
  const topTags = (tagRows ?? []).slice(0, 15).map((t) => t.tag);
  if (tag && !topTags.some((t) => tagKey(t) === tagKey(tag))) topTags.unshift(tag);

  return (
    <>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">Știri</h1>
      <p className="mt-1 text-sm text-slate-500">Noutăți din campionate: anunțuri, programe, rezultate.</p>

      {(organisers ?? []).length > 0 && (
        <div className="mt-4">
          <ChipLinks
            active={org}
            items={[
              { key: "", label: "Toate", href: href({ org: "" }) },
              ...(organisers ?? []).map((o) => ({ key: o.code, label: o.name, href: href({ org: o.code }) })),
            ]}
          />
        </div>
      )}
      {topTags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {topTags.map((t) => {
            const on = tagKey(t) === tagKey(tag);
            return (
              <Link
                key={t}
                href={href({ tag: on ? "" : t })}
                scroll={false}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  on ? "bg-court-orange-strong text-white" : "bg-subtle-fill text-navy hover:bg-slate-200"
                }`}
              >
                #{t}
                {on && " ✕"}
              </Link>
            );
          })}
        </div>
      )}

      {news.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          {org || tag ? "Nicio știre pentru acest filtru." : "Nu există știri publicate încă."}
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
