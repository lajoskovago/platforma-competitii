import Link from "next/link";
import type { ReactNode } from "react";
import { ClubInstall } from "@/components/public/club-install";
import { GameGrid } from "@/components/public/game-card";
import { Paragraphs } from "@/components/public/rich-text";
import { ShareButtons } from "@/components/public/share-buttons";
import { clubMediaUrl, externalUrl, type ClubSection, type clubTheme } from "@/lib/club-media";
import { longDay, type PublicGame } from "@/lib/public-site";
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

/** The "Sport" club home page (header and footer come from the club layout): hero mosaic and sections. */
export function SportClubPage(p: SportPageProps) {
  const { club, url, theme, order, teams, upcoming, results, posts, albums, photos, sponsors, live, teamName } = p;
  const cover = clubMediaUrl(club.cover_path);
  const withImg = posts.filter((x) => x.image_path);
  const hero = withImg.slice(0, 3);
  const rest = posts.filter((x) => !hero.includes(x));
  const tint = (i: number) => (i % 2 === 0 ? theme.accent : theme.primary);
  const postHref = (id: string) => `/cluburi/${club.slug}/postari/${id}`;
  const postDate = (x: Post) => `${longDay(x.created_at)}${x.team_id && teamName.get(x.team_id) ? ` · ${teamName.get(x.team_id)}` : ""}`;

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
    // the photo mosaic sits right under the club header
    <div className="-mt-6 sm:-mt-8">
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

    </div>
  );
}
