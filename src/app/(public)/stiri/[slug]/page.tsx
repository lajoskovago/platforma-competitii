import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { APP_NAME } from "@/lib/brand";
import { longDay, newsImageUrl, type News } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

async function getNews(slug: string) {
  const { data } = await createSupabasePublic().from("news").select("*").eq("slug", slug).maybeSingle();
  return data as News | null;
}

export async function generateMetadata({ params }: PageProps<"/stiri/[slug]">) {
  const item = await getNews((await params).slug);
  if (!item) return { title: `Știri – ${APP_NAME}` };
  const image = newsImageUrl(item.image_path);
  return {
    title: `${item.title} – ${APP_NAME}`,
    description: item.summary ?? undefined,
    openGraph: { title: item.title, description: item.summary ?? undefined, images: image ? [image] : undefined },
  };
}

/** Plain text with clickable links (the body is text, never HTML). */
function linkify(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-words text-orange-700 underline">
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
  const paragraphs = item.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/stiri" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        ← Toate știrile
      </Link>
      <time className="mt-4 block text-xs font-semibold uppercase tracking-wide text-orange-700" dateTime={item.published_at}>
        {longDay(item.published_at)}
      </time>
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
    </article>
  );
}
