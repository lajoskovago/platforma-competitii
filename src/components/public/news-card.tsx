import Link from "next/link";
import { BrandMark } from "@/components/brand-logo";
import { longDay, newsImageUrl, type News } from "@/lib/public-site";

/**
 * Card of a news item: image (or a branded placeholder), date, title and summary.
 * `featured`: bigger, image beside the text on wide screens; `compact`: small image beside the text.
 */
export function NewsCard({ item, featured = false, compact = false }: { item: News; featured?: boolean; compact?: boolean }) {
  const image = newsImageUrl(item.image_path);
  return (
    <Link
      href={`/stiri/${item.slug}`}
      className={`group flex overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
        featured ? "flex-col md:flex-row" : compact ? "flex-row" : "flex-col"
      }`}
    >
      <div
        className={`relative shrink-0 overflow-hidden bg-slate-900 ${
          featured ? "aspect-[16/9] md:aspect-auto md:w-1/2" : compact ? "w-28 sm:w-36" : "aspect-[16/9]"
        }`}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- images come from Supabase Storage, sized by CSS
          <img src={image} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700"
          >
            <BrandMark size={compact ? 40 : 72} tone="light" />
          </div>
        )}
      </div>
      <div className={`flex min-w-0 flex-1 flex-col ${compact ? "p-3" : "p-4"}`}>
        <time className="text-xs font-medium uppercase tracking-wide text-brand-700" dateTime={item.published_at}>
          {longDay(item.published_at)}
        </time>
        <h3 className={`mt-1 font-bold leading-snug text-slate-900 group-hover:text-brand-700 ${featured ? "text-xl sm:text-2xl" : "text-base"} ${compact ? "line-clamp-2 text-sm" : ""}`}>
          {item.title}
        </h3>
        {item.summary && <p className={`mt-2 text-sm text-slate-600 ${compact ? "line-clamp-2" : "line-clamp-3"}`}>{item.summary}</p>}
        {!compact && (item.tags ?? []).length > 0 && (
          <div className="mt-auto flex flex-wrap gap-1 pt-3">
            {(item.tags ?? []).slice(0, 3).map((t) => (
              <span key={t} className="rounded-full bg-subtle-fill px-2 py-0.5 text-[11px] font-semibold text-navy">
                #{t}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
