import { Facebook, Globe, Instagram, Mail, Phone, Youtube } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ClubInstall } from "@/components/public/club-install";
import { FollowClubButton } from "@/components/public/follow";
import { GameGrid } from "@/components/public/game-card";
import { Paragraphs } from "@/components/public/rich-text";
import { ShareButtons } from "@/components/public/share-buttons";
import { clubMediaUrl, externalUrl, type ClubSection, type clubTheme } from "@/lib/club-media";
import { longDay, type PublicGame } from "@/lib/public-site";
import { sportFonts } from "@/lib/sport-fonts";
import type { PublicClub } from "../club-data";

type Post = { id: string; title: string; body: string | null; image_path: string | null; team_id: string | null; created_at: string };
type Team = { team_id: string | null; team_name: string | null; category_code: string | null };

export type SportPageProps = {
  club: PublicClub;
  logo: string | null;
  url: string;
  theme: ReturnType<typeof clubTheme>;
  order: ClubSection[];
  teams: Team[];
  upcoming: PublicGame[];
  results: PublicGame[];
  posts: Post[];
  albums: { id: string; title: string }[];
  photos: { album_id: string; path: string }[];
  sponsors: { id: string; name: string; url: string | null; logo_path: string | null }[];
  live: Parameters<typeof GameGrid>[0]["live"];
  teamName: Map<string | null, string>;
};

function TikTok({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 0 1 0-5.18c.27 0 .53.04.77.12V9.68a5.7 5.7 0 0 0-.77-.05A5.68 5.68 0 0 0 4.18 15.3 5.68 5.68 0 0 0 9.86 21a5.68 5.68 0 0 0 5.68-5.68V9.01a7.33 7.33 0 0 0 4.28 1.37V7.3a4.28 4.28 0 0 1-3.22-1.48Z" />
    </svg>
  );
}

/** Section title as on many club sites: tall condensed letters in the accent colour, underlined. */
function Title({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2
      id={id}
      className="mb-5 scroll-mt-24 font-sport text-5xl leading-none tracking-wide uppercase underline decoration-4 underline-offset-[10px] sm:text-6xl"
      style={{ color: "var(--club-a)" }}
    >
      {children}
    </h2>
  );
}

/** A news tile: the photo tinted in the club's colours (alternating), title in white at the bottom. */
function Tile({ href, img, title, date, tint, big = false }: { href: string; img: string | null; title: string; date: string; tint: string; big?: boolean }) {
  return (
    <Link href={href} className={`group relative block overflow-hidden ${big ? "min-h-72 sm:min-h-[28rem]" : "min-h-56"}`} style={{ background: tint }}>
      {img && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
          <span className="absolute inset-0 opacity-55 transition duration-500 group-hover:opacity-25" style={{ background: tint }} />
        </>
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
      <span className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
        <span className={`block font-bold leading-snug drop-shadow ${big ? "text-xl sm:text-2xl" : "text-base"}`}>{title}</span>
        <span className="mt-3 block text-sm opacity-90">{date}</span>
      </span>
    </Link>
  );
}

/** The "Sport" club page: looks like a club's own website, in its colours and type. */
export function SportClubPage(p: SportPageProps) {
  const { club, logo, url, theme, order, teams, upcoming, results, posts, albums, photos, sponsors, live, teamName } = p;
  const cover = clubMediaUrl(club.cover_path);
  const withImg = posts.filter((x) => x.image_path);
  const hero = withImg.slice(0, 3);
  const rest = posts.filter((x) => !hero.includes(x));
  const tint = (i: number) => (i % 2 === 0 ? theme.accent : theme.primary);
  const postHref = (id: string) => `/cluburi/${club.slug}/postari/${id}`;
  const postDate = (x: Post) => `${longDay(x.created_at)}${x.team_id && teamName.get(x.team_id) ? ` · ${teamName.get(x.team_id)}` : ""}`;
  const socials = [
    { href: externalUrl(club.facebook), label: "Facebook", icon: <Facebook className="size-5" aria-hidden /> },
    { href: externalUrl(club.instagram), label: "Instagram", icon: <Instagram className="size-5" aria-hidden /> },
    { href: externalUrl(club.youtube), label: "YouTube", icon: <Youtube className="size-5" aria-hidden /> },
    { href: externalUrl(club.tiktok), label: "TikTok", icon: <TikTok className="size-5" /> },
  ].filter((s) => s.href);
  const nav = [
    { id: "stiri", label: "Știri", show: order.includes("news") },
    { id: "meciuri", label: "Meciuri", show: order.includes("games") },
    { id: "rezultate", label: "Rezultate", show: order.includes("results") },
    { id: "galerie", label: "Galerie", show: order.includes("gallery") && albums.length > 0 },
    { id: "echipe", label: "Echipe", show: teams.length > 0 },
    { id: "contact", label: "Contact", show: true },
  ].filter((n) => n.show);

  const sections: Record<ClubSection, ReactNode> = {
    news: (
      <section>
        <Title id="stiri">Știri</Title>
        {posts.length === 0 ? (
          <p className="border-2 border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Clubul nu a publicat încă știri.</p>
        ) : rest.length === 0 ? null : (
          <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((x, i) => (
              <Tile key={x.id} href={postHref(x.id)} img={clubMediaUrl(x.image_path)} title={x.title} date={postDate(x)} tint={tint(i + 1)} />
            ))}
          </div>
        )}
      </section>
    ),
    games: (
      <section>
        <Title id="meciuri">Meciuri</Title>
        <GameGrid games={upcoming} byDay live={live} empty="Nicio echipă a clubului nu are meciuri programate." />
      </section>
    ),
    results: (
      <section>
        <Title id="rezultate">Rezultate</Title>
        <GameGrid games={results} byDay live={live} empty="Încă nu sunt rezultate." />
      </section>
    ),
    gallery: albums.length > 0 && (
      <section>
        <Title id="galerie">Galerie foto</Title>
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
          {albums.map((al, i) => {
            const inAlbum = photos.filter((ph) => ph.album_id === al.id);
            if (!inAlbum.length) return null;
            return (
              <Link key={al.id} href={`/cluburi/${club.slug}/galerie/${al.id}`} className="group relative block aspect-square overflow-hidden" style={{ background: tint(i) }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={clubMediaUrl(inAlbum[0].path)!} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-3 text-white">
                  <span className="block truncate font-sport text-2xl leading-none tracking-wide uppercase">{al.title}</span>
                  <span className="text-xs opacity-90">
                    {inAlbum.length} {inAlbum.length === 1 ? "poză" : "poze"}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    ),
  };

  return (
    <div className={`${sportFonts} font-sport-body`} style={{ "--club-p": theme.primary, "--club-a": theme.accent } as CSSProperties}>
      {/* header: white logo block + bar in the club colour */}
      <header className="flex shadow-lg" style={{ background: theme.primary, color: theme.text }}>
        <div className="flex w-24 shrink-0 items-center justify-center bg-white p-2 sm:w-36 sm:p-4">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={`Logo ${club.name}`} className="max-h-28 w-full object-contain" />
          ) : (
            <span className="font-sport text-4xl" style={{ color: theme.primary }}>
              {club.name?.slice(0, 3).toUpperCase()}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 border-b border-current/15 px-4 py-2 sm:px-6">
            {socials.map((s) => (
              <a key={s.label} href={s.href!} target="_blank" rel="noreferrer" aria-label={s.label} className="opacity-80 hover:opacity-100">
                {s.icon}
              </a>
            ))}
            <span className="ml-auto text-xs font-medium opacity-70">
              {club.city}
              {club.founded ? ` · din ${club.founded}` : ""}
            </span>
          </div>
          <div className="px-4 py-3 sm:px-6 sm:py-4">
            <h1 className="font-sport text-4xl leading-[0.95] tracking-wide uppercase sm:text-6xl">{club.name}</h1>
            <div className="mt-3">
              <FollowClubButton clubId={club.id} accent={theme.accent} onAccent={theme.onAccent} />
            </div>
          </div>
          <nav className="flex overflow-x-auto text-sm font-bold uppercase" aria-label="Secțiuni">
            {nav.map((n, i) => (
              <a
                key={n.id}
                href={`#${n.id}`}
                className="shrink-0 px-4 py-3 hover:bg-current/10 sm:px-5"
                style={i === 0 ? { background: theme.accent, color: theme.onAccent } : undefined}
              >
                {n.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {/* hero mosaic: the latest news with photos (or the cover) */}
      {hero.length > 0 ? (
        <div className={`grid gap-1 ${hero.length > 1 ? "lg:grid-cols-2" : ""}`}>
          <Tile href={postHref(hero[0].id)} img={clubMediaUrl(hero[0].image_path)} title={hero[0].title} date={postDate(hero[0])} tint={theme.primary} big />
          {hero.length > 1 && (
            <div className="grid gap-1">
              {hero.slice(1).map((x, i) => (
                <Tile key={x.id} href={postHref(x.id)} img={clubMediaUrl(x.image_path)} title={x.title} date={postDate(x)} tint={tint(i)} />
              ))}
            </div>
          )}
        </div>
      ) : (
        cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="aspect-[3/1] w-full object-cover" />
        )
      )}

      {club.recruit_on && club.recruit_text && (
        <section className="mt-1 p-5 sm:p-8" style={{ background: theme.accent, color: theme.onAccent }}>
          <p className="font-sport text-4xl leading-none tracking-wide uppercase sm:text-5xl">🏀 Vino la baschet!</p>
          <Paragraphs text={club.recruit_text} className="mt-2 max-w-3xl text-base" />
          {club.recruit_contact && <p className="mt-3 font-bold">Contact: {club.recruit_contact}</p>}
        </section>
      )}

      <div className="mt-12 space-y-14">
        {order.map((key) => (
          <div key={key}>{sections[key]}</div>
        ))}

        {teams.length > 0 && (
          <section>
            <Title id="echipe">Echipe</Title>
            <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-4">
              {teams.map((t) => (
                <Link
                  key={t.team_id}
                  href={`/echipa/${t.team_id}`}
                  className="flex items-center gap-3 border-l-4 bg-surface px-4 py-3 shadow-sm hover:bg-subtle-fill"
                  style={{ borderColor: theme.accent }}
                >
                  <span className="font-sport text-2xl leading-none" style={{ color: theme.primary }}>
                    {t.category_code}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-navy">{t.team_name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {club.about && (
          <section>
            <Title id="despre">Despre club</Title>
            <Paragraphs text={club.about} className="max-w-3xl text-base text-slate-700" />
          </section>
        )}

        {sponsors.length > 0 && (
          <section>
            <Title id="parteneri">Parteneri</Title>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-6">
              {sponsors.map((sp) => {
                const img = clubMediaUrl(sp.logo_path);
                const inner = img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img} alt={sp.name} className="h-16 w-full object-contain grayscale transition group-hover:grayscale-0" />
                ) : (
                  <span className="font-bold text-navy">{sp.name}</span>
                );
                const cls = "group flex min-h-28 items-center justify-center bg-white p-4 text-center shadow-sm";
                const href = externalUrl(sp.url);
                return href ? (
                  <a key={sp.id} href={href} target="_blank" rel="noreferrer sponsored" className={cls} title={sp.name}>
                    {inner}
                  </a>
                ) : (
                  <div key={sp.id} className={cls} title={sp.name}>
                    {inner}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <ClubInstall clubName={club.name ?? "Clubul"} color={theme.primary} textColor={theme.text} />
          <section className="rounded-2xl border border-subtle bg-surface p-4 shadow-sm">
            <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">Trimite pagina</h2>
            <ShareButtons url={url} title={club.name ?? ""} text={`${club.name}: știri, meciuri, rezultate și poze.`} />
          </section>
        </div>
      </div>

      {/* club footer */}
      <footer id="contact" className="mt-14 scroll-mt-24" style={{ background: theme.primary, color: theme.text }}>
        <div className="grid gap-8 p-6 sm:grid-cols-3 sm:p-8">
          <div>
            <p className="font-sport text-3xl tracking-wide uppercase">Contact</p>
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
            <p className="font-sport text-3xl tracking-wide uppercase">Social media</p>
            <div className="mt-3 flex gap-4">
              {socials.length ? (
                socials.map((s) => (
                  <a key={s.label} href={s.href!} target="_blank" rel="noreferrer" aria-label={s.label} className="opacity-80 hover:opacity-100">
                    {s.icon}
                  </a>
                ))
              ) : (
                <span className="text-sm opacity-70">—</span>
              )}
            </div>
          </div>
          <div>
            <p className="font-sport text-3xl tracking-wide uppercase">Pe FiveCourt</p>
            <p className="mt-3 text-sm opacity-80">Programul, rezultatele și scorul live al tuturor echipelor clubului, cu notificări pe telefon.</p>
          </div>
        </div>
        <p className="bg-black/20 px-6 py-3 text-center text-xs opacity-80">
          © {new Date().getFullYear()} {club.name} · pagină realizată pe FiveCourt
        </p>
      </footer>
    </div>
  );
}
