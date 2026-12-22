import { Facebook, Globe, Instagram, Mail, Phone, Youtube } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo, BrandMark } from "@/components/brand-logo";
import { FollowClubButton } from "@/components/public/follow";
import { externalUrl, type clubTheme } from "@/lib/club-media";
import type { PublicClub } from "../club-data";

type Theme = ReturnType<typeof clubTheme>;
export type ClubNavItem = { id: string; label: string };

function TikTok({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 0 1 0-5.18c.27 0 .53.04.77.12V9.68a5.7 5.7 0 0 0-.77-.05A5.68 5.68 0 0 0 4.18 15.3 5.68 5.68 0 0 0 9.86 21a5.68 5.68 0 0 0 5.68-5.68V9.01a7.33 7.33 0 0 0 4.28 1.37V7.3a4.28 4.28 0 0 1-3.22-1.48Z" />
    </svg>
  );
}

type Social = { href: string; label: string; icon: ReactNode };

export function clubSocials(club: PublicClub): Social[] {
  const all: { href: string | null; label: string; icon: ReactNode }[] = [
    { href: externalUrl(club.facebook), label: "Facebook", icon: <Facebook className="size-5" aria-hidden /> },
    { href: externalUrl(club.instagram), label: "Instagram", icon: <Instagram className="size-5" aria-hidden /> },
    { href: externalUrl(club.youtube), label: "YouTube", icon: <Youtube className="size-5" aria-hidden /> },
    { href: externalUrl(club.tiktok), label: "TikTok", icon: <TikTok className="size-5" /> },
  ];
  return all.filter((s): s is Social => !!s.href);
}

/** Small "made with FiveCourt" link: the only FiveCourt branding on a club's own pages. */
function MadeWith({ tone }: { tone: "light" | "dark" }) {
  return (
    <Link
      href="/"
      title="FiveCourt: rezultate, scor live și aplicații pentru cluburi de baschet"
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
        tone === "light" ? "bg-white/10 text-white/80 hover:bg-white/20" : "bg-slate-900/5 text-slate-600 hover:bg-slate-900/10"
      }`}
    >
      <BrandMark size={14} tone={tone === "light" ? "light" : "dark"} />
      FiveCourt
    </Link>
  );
}

/**
 * Top of every page of a club (home, posts, gallery): the club's own header, as if it were its app.
 * Sport style: colour bar with the logo on a white block, name, socials, follow, section menu.
 * Classic style: a slim bar in the club colour (the home page has its own big header below).
 */
export function ClubHeader({ club, logo, theme, nav, sport }: { club: PublicClub; logo: string | null; theme: Theme; nav: ClubNavItem[]; sport: boolean }) {
  const home = `/cluburi/${club.slug}`;
  const socials = clubSocials(club);
  const logoTile = (cls: string, img: string) =>
    logo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logo} alt={`Logo ${club.name}`} className={img} />
    ) : (
      <span className={cls} style={{ color: theme.primary }}>
        {club.name?.slice(0, 3).toUpperCase()}
      </span>
    );

  if (!sport)
    return (
      <header className="sticky top-0 z-20 shadow-md" style={{ background: theme.primary, color: theme.text }}>
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link href={home} className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1">
              {logoTile("text-sm font-extrabold", "h-full w-full object-contain")}
            </span>
            <span className="truncate font-display text-lg font-extrabold uppercase">{club.name}</span>
          </Link>
          <nav className="ml-auto hidden items-center gap-1 text-sm font-semibold md:flex" aria-label="Secțiuni">
            {nav.map((n) => (
              <Link key={n.id} href={`${home}#${n.id}`} className="rounded-full px-3 py-1.5 hover:bg-current/10">
                {n.label}
              </Link>
            ))}
          </nav>
          <span className="ml-auto md:ml-2">
            <MadeWith tone={theme.text === "#FFFFFF" ? "light" : "dark"} />
          </span>
        </div>
      </header>
    );

  return (
    <header className="flex shadow-lg" style={{ background: theme.primary, color: theme.text }}>
      <Link href={home} className="flex w-24 shrink-0 items-center justify-center bg-white p-2 sm:w-36 sm:p-4" aria-label={club.name ?? "Acasă"}>
        {logoTile("font-sport text-4xl", "max-h-28 w-full object-contain")}
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3 border-b border-current/15 px-4 py-2 sm:px-6">
          {socials.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} className="opacity-80 hover:opacity-100">
              {s.icon}
            </a>
          ))}
          <span className="ml-auto hidden text-xs font-medium opacity-70 sm:inline">
            {club.city}
            {club.founded ? ` · din ${club.founded}` : ""}
          </span>
          <span className="ml-auto sm:ml-2">
            <MadeWith tone={theme.text === "#FFFFFF" ? "light" : "dark"} />
          </span>
        </div>
        <div className="px-4 py-3 sm:px-6 sm:py-4">
          <Link href={home} className="block">
            <span className="block font-sport text-4xl leading-[0.95] tracking-wide uppercase sm:text-6xl">{club.name}</span>
          </Link>
          <div className="mt-3">
            <FollowClubButton clubId={club.id} accent={theme.accent} onAccent={theme.onAccent} />
          </div>
        </div>
        <nav className="flex overflow-x-auto text-sm font-bold uppercase" aria-label="Secțiuni">
          {nav.map((n, i) => (
            <Link
              key={n.id}
              href={`${home}#${n.id}`}
              className="shrink-0 px-4 py-3 hover:bg-current/10 sm:px-5"
              style={i === 0 ? { background: theme.accent, color: theme.onAccent } : undefined}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** Bottom of every page of a club: contact, social links, the club app, and a small FiveCourt link. */
export function ClubFooter({ club, theme, sport }: { club: PublicClub; theme: Theme; sport: boolean }) {
  const socials = clubSocials(club);
  const heading = sport ? "font-sport text-3xl tracking-wide uppercase" : "font-display text-lg font-extrabold uppercase";
  return (
    <footer id="contact" className="mt-14 scroll-mt-24" style={{ background: theme.primary, color: theme.text }}>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:grid-cols-3 sm:px-6 lg:px-8">
        <div>
          <p className={heading}>Contact</p>
          <ul className="mt-3 space-y-2 text-sm">
            {club.contact_phone && (
              <li className="flex items-center gap-2">
                <Phone className="size-4 opacity-70" aria-hidden />
                <a href={`tel:${club.contact_phone.replace(/\s+/g, "")}`} className="hover:underline">
                  {club.contact_phone}
                </a>
              </li>
            )}
            {club.contact_email && (
              <li className="flex items-center gap-2">
                <Mail className="size-4 opacity-70" aria-hidden />
                <a href={`mailto:${club.contact_email}`} className="break-all hover:underline">
                  {club.contact_email}
                </a>
              </li>
            )}
            {club.website && (
              <li className="flex items-center gap-2">
                <Globe className="size-4 opacity-70" aria-hidden />
                <a href={externalUrl(club.website)!} target="_blank" rel="noreferrer" className="break-all hover:underline">
                  {club.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                </a>
              </li>
            )}
            {!club.contact_phone && !club.contact_email && !club.website && <li className="opacity-70">{club.city}</li>}
          </ul>
        </div>
        <div>
          <p className={heading}>Social media</p>
          <div className="mt-3 flex gap-4">
            {socials.length ? (
              socials.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} className="opacity-80 hover:opacity-100">
                  {s.icon}
                </a>
              ))
            ) : (
              <span className="text-sm opacity-70">—</span>
            )}
          </div>
        </div>
        <div>
          <p className={heading}>{club.name}</p>
          <p className="mt-3 text-sm opacity-80">
            Știri, programul și rezultatele tuturor echipelor clubului, cu scor live și notificări pe telefon.
          </p>
        </div>
      </div>
      <div className="bg-black/20">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs sm:px-6 lg:px-8">
          <span className="opacity-80">
            © {new Date().getFullYear()} {club.name}
          </span>
          <Link href="/" className="inline-flex items-center gap-2 opacity-80 hover:opacity-100" title="Mergi la FiveCourt">
            <span>Realizat cu</span>
            <BrandLogo size={18} tone={theme.text === "#FFFFFF" ? "white" : "dark"} />
          </Link>
        </div>
      </div>
    </footer>
  );
}
