import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { ShareButtons } from "@/components/public/share-buttons";
import { tagHref } from "@/lib/news-tags";
import { longDay, newsImageUrl, type News } from "@/lib/public-site";
import { siteOrigin } from "@/lib/site-url";
import { createSupabasePublic } from "@/lib/supabase/public";

async function getNews(slug: string) {
  const { data } = await createSupabasePublic().from("news").select("*").eq("slug", slug).maybeSingle();
  return data as News | null;
}

export async function generateMetadata({ params }: PageProps<"/stiri/[slug]">) {
  const item = await getNews((await params).slug);
  if (!item) return { title: `Știri` };
  const origin = await siteOrigin();
  const url = `${origin}/stiri/${item.slug}`;
  // link previews (Facebook, WhatsApp): the article's photo, or a generated FiveCourt card
  const image = newsImageUrl(item.image_path) ?? `${url}/imagine`;
  return {
    title: `${item.title}`,
    description: item.summary ?? undefined,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      siteName: "FiveCourt",
      locale: "ro_RO",
      title: item.title,
      description: item.summary ?? undefined,
      publishedTime: item.published_at,
      tags: item.tags,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: item.title, description: item.summary ?? undefined, images: [image] },
  };
}

/** Plain text with clickable links (the body is text, never HTML). */
function linkify(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-words text-brand-700 underline">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/** One news article. */
export default async function NewsArticlePage({ params }: PageProps<"/stiri/[slug]">) {
  const item = await getNews((await params).slug);
  if (!item) notFound();
  const image = newsImageUrl(item.image_path);
  const url = `${await siteOrigin()}/stiri/${item.slug}`;
  const supabase = createSupabasePublic();
  const [{ data: cats }, { data: teams }, { data: org }] = await Promise.all([
    item.category_ids.length
      ? supabase
          .from("public_categories")
          .select("code:category_code, name:category_name, scope:category_scope")
          .in("category_id", item.category_ids)
          .order("category_sort")
      : Promise.resolve({ data: [] }),
    item.team_ids.length
      ? supabase.from("public_teams").select("team_id, team_name, category_code").in("team_id", item.team_ids).order("team_name")
      : Promise.resolve({ data: [] }),
    item.organiser ? supabase.from("organisers").select("name").eq("code", item.organiser).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const paragraphs = item.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/stiri" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        ← Toate știrile
      </Link>
      <p className="mt-4 flex flex-wrap items-center gap-x-2 text-xs font-semibold uppercase tracking-wide text-brand-700">
        <time dateTime={item.published_at}>{longDay(item.published_at)}</time>
        {org && (
          <Link href={`/stiri?org=${item.organiser}`} className="text-muted normal-case hover:text-navy">
            · {org.name}
          </Link>
        )}
      </p>
      <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl">{item.title}</h1>
      {item.summary && <p className="mt-3 text-lg text-slate-600">{item.summary}</p>}
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- images come from Supabase Storage, sized by CSS
        <img src={image} alt="" className="mt-6 aspect-[16/9] w-full rounded-2xl object-cover shadow-sm" />
      )}
      <div className="mt-6 space-y-4 text-base leading-relaxed text-slate-800">
        {paragraphs.map((p, i) => (
          <p key={i}>
            {p.split("\n").map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {linkify(line)}
              </Fragment>
            ))}
          </p>
        ))}
      </div>

      {(item.tags.length > 0 || (cats ?? []).length > 0 || (teams ?? []).length > 0) && (
        <div className="mt-8 flex flex-wrap gap-1.5 border-t border-subtle pt-5">
          {(cats ?? []).map((c) => (
            <Link
              key={c.code}
              href={c.scope === "national" ? `/campionatul-national?cat=${c.code}` : `/campionat/${c.code}`}
              className="rounded-full bg-navy px-3 py-1 text-xs font-bold text-white"
            >
              🏆 {c.scope === "national" ? c.name : c.code}
            </Link>
          ))}
          {(teams ?? []).map((t) => (
            <Link key={t.team_id} href={`/echipa/${t.team_id}`} className="rounded-full border border-navy px-3 py-1 text-xs font-bold text-navy">
              {t.team_name} · {t.category_code}
            </Link>
          ))}
          {item.tags.map((t) => (
            <Link key={t} href={tagHref(t)} className="rounded-full bg-subtle-fill px-3 py-1 text-xs font-semibold text-navy hover:bg-slate-200">
              #{t}
            </Link>
          ))}
        </div>
      )}

      <section className="mt-6 rounded-2xl border border-subtle bg-surface p-4">
        <h2 className="mb-3 text-sm font-bold text-navy">Distribuie știrea</h2>
        <ShareButtons url={url} title={item.title} text={item.summary ? `*${item.title}*\n${item.summary}` : `*${item.title}*`} />
      </section>
    </article>
  );
}
