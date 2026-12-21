import type { ReactNode } from "react";
import { brandAssetUrl } from "@/lib/competitions";

/** Banner + logo + title of a custom organiser or competition, in its own colour. */
export function BrandHeader({
  banner,
  logo,
  kicker,
  title,
  accent,
  children,
}: {
  banner: string | null;
  logo: string | null;
  kicker: ReactNode;
  title: string;
  accent: string | null;
  children?: ReactNode;
}) {
  const color = accent ?? "#FF5E1A";
  const bannerUrl = brandAssetUrl(banner);
  const logoUrl = brandAssetUrl(logo);
  return (
    <header className="overflow-hidden rounded-3xl border border-subtle bg-surface shadow-sm">
      {bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bannerUrl} alt="" className="aspect-[4/1] w-full object-cover" />
      ) : (
        <div aria-hidden className="h-3 w-full" style={{ backgroundColor: color }} />
      )}
      <div className="flex items-center gap-4 p-4 sm:p-6">
        {logoUrl && (
          <span className="-mt-12 flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-subtle bg-white p-1.5 shadow-sm sm:-mt-16 sm:h-24 sm:w-24">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoUrl} alt="" className="h-full w-full object-contain" />
          </span>
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.15em]" style={{ color }}>
            {kicker}
          </p>
          <h1 className="font-display text-3xl leading-tight font-extrabold text-navy sm:text-4xl">{title}</h1>
          {children}
        </div>
      </div>
    </header>
  );
}

export type Sponsor = { id: string | null; name: string | null; logo_path: string | null; url: string | null };

export function SponsorStrip({ sponsors }: { sponsors: Sponsor[] }) {
  if (!sponsors.length) return null;
  return (
    <section className="mt-10 rounded-2xl border border-subtle bg-surface p-4">
      <p className="mb-3 text-center text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Sponsori și parteneri</p>
      <ul className="flex flex-wrap items-center justify-center gap-6">
        {sponsors.map((s) => {
          const img = (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brandAssetUrl(s.logo_path)!} alt={s.name ?? ""} title={s.name ?? ""} className="h-12 w-28 object-contain" />
          );
          return (
            <li key={s.id}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer sponsored">
                  {img}
                </a>
              ) : (
                img
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
