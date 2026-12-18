import Link from "next/link";

/** Segmented control made of links (the choice lives in the URL, so it can be shared). */
export function LinkTabs({ items, active }: { items: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex gap-1 rounded-full bg-slate-200/70 p-1">
        {items.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            scroll={false}
            aria-current={t.key === active ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              t.key === active ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Wrapping chips (categories, tournaments). */
export function ChipLinks({ items, active }: { items: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {items.map((c) => (
        <Link
          key={c.key}
          href={c.href}
          scroll={false}
          aria-current={c.key === active ? "page" : undefined}
          className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
            c.key === active
              ? "border-brand-600 bg-brand-600 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:border-brand-300"
          }`}
        >
          {c.label}
        </Link>
      ))}
    </div>
  );
}

/** Heading of a public section, with an optional link on the right. */
export function SiteSection({
  title,
  link,
  children,
  className = "",
}: {
  title: string;
  link?: { href: string; label: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`mt-10 ${className}`}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="font-display text-2xl leading-tight font-extrabold tracking-tight text-brand-900 sm:text-3xl">{title}</h2>
        {link && (
          <Link href={link.href} className="shrink-0 text-sm font-semibold text-brand-700 hover:text-brand-800">
            {link.label} →
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
