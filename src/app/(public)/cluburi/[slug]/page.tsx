import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClubInstall } from "@/components/public/club-install";
import { FollowClubButton } from "@/components/public/follow";
import { GameGrid } from "@/components/public/game-card";
import { Paragraphs } from "@/components/public/rich-text";
import { ShareButtons } from "@/components/public/share-buttons";
import { SiteSection } from "@/components/public/tabs";
import { clubIconUrl, clubShortName } from "@/lib/club-app";
import { clubMediaUrl, clubSections, clubTheme, externalUrl, type ClubSection } from "@/lib/club-media";
import { clubLogoUrl, getLiveScores, longDay, type PublicGame } from "@/lib/public-site";
import { siteOrigin } from "@/lib/site-url";
import { createSupabasePublic } from "@/lib/supabase/public";
import { getClub } from "../club-data";
import { SportClubPage } from "./sport";

async function load(slug: string) {
  const club = await getClub(slug);
  if (!club) return null;
  const supabase = createSupabasePublic();
  const { data: teams } = await supabase
    .from("public_teams")
    .select("team_id, team_name, category_code, category_name, category_scope, category_sort")
    .eq("club_id", club.id)
    .order("category_sort")
    .order("team_name");
  const teamIds = (teams ?? []).map((t) => t.team_id).filter((t): t is string => !!t);
  const list = teamIds.join(",");
  const [{ data: games }, { data: posts }, { data: albums }, { data: photos }, { data: sponsors }, live] = await Promise.all([
    teamIds.length
      ? supabase.from("public_games").select("*").or(`home_team_id.in.(${list}),away_team_id.in.(${list})`).order("starts_at").limit(400)
      : Promise.resolve({ data: [] as PublicGame[] }),
    supabase.from("club_posts").select("id, title, body, image_path, team_id, created_at").eq("club_id", club.id).order("created_at", { ascending: false }).limit(12),
    supabase.from("club_albums").select("id, title, taken_on, created_at").eq("club_id", club.id).order("created_at", { ascending: false }),
    supabase.from("club_photos").select("id, album_id, path").eq("club_id", club.id).order("created_at"),
    supabase.from("club_sponsors").select("id, name, url, logo_path").eq("club_id", club.id).order("position"),
    getLiveScores(),
  ]);
  return { club, teams: teams ?? [], games: (games ?? []) as PublicGame[], posts: posts ?? [], albums: albums ?? [], photos: photos ?? [], sponsors: sponsors ?? [], live };
}

export async function generateMetadata({ params }: PageProps<"/cluburi/[slug]">): Promise<Metadata> {
  const club = await getClub((await params).slug);
  if (!club) return { title: "Club" };
  const url = `${await siteOrigin()}/cluburi/${club.slug}`;
  const description = `${club.name}${club.city ? `, ${club.city}` : ""}: noutăți, echipe, meciuri, rezultate și poze pe FiveCourt.`;
  const image = clubMediaUrl(club.cover_path) ?? clubLogoUrl(club.logo_path);
  return {
    title: club.name ?? "Club",
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: "FiveCourt", locale: "ro_RO", title: club.name ?? "", description, images: image ? [{ url: image }] : undefined },
    // the club's own installable app (name, colour, logo; opens on this page)
    manifest: `/cluburi/${club.slug}/app.webmanifest`,
    appleWebApp: { capable: true, title: clubShortName(club.name ?? "Club"), statusBarStyle: "default" },
    icons: {
      icon: [
        { url: "/brand/favicon.ico", sizes: "any" },
        { url: "/brand/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      ],
      apple: { url: clubIconUrl(club, 180), sizes: "180x180" },
    },
  };
}

export async function generateViewport({ params }: PageProps<"/cluburi/[slug]">): Promise<Viewport> {
  const club = await getClub((await params).slug);
  return { themeColor: clubTheme(club ?? {}).primary };
}

function Social({ href, label }: { href: string | null; label: string }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="rounded-full bg-current/15 px-3 py-1.5 text-xs font-semibold hover:bg-current/25">
      {label}
    </a>
  );
}

/** A club's public page: posts, games of all its teams, photos, sponsors, recruitment. */
export default async function PublicClubPage({ params }: PageProps<"/cluburi/[slug]">) {
  const data = await load((await params).slug);
  if (!data) notFound();
  const { club, teams, games, posts, albums, photos, sponsors, live } = data;
  const cover = clubMediaUrl(club.cover_path);
  const logo = clubLogoUrl(club.logo_path);
  const url = `${await siteOrigin()}/cluburi/${club.slug}`;
  const upcoming = games.filter((g) => !g.is_done).slice(0, 8);
  const results = games
    .filter((g) => g.is_done)
    .reverse()
    .slice(0, 8);
  const teamName = new Map(teams.map((t) => [t.team_id, `${t.category_code} ${t.team_name}`]));
  const hasContact = club.contact_email || club.contact_phone || club.website;
  const theme = clubTheme(club);
  const order = clubSections(club.page_sections);
  if (club.page_style === "sport") {
    return (
      <>
        <Link href="/cluburi" className="mb-3 inline-block py-1 text-sm text-slate-500">
          ← Cluburi
        </Link>
        <SportClubPage
          {...{ club, logo, url, theme, order, upcoming, results, posts, albums, photos, sponsors, live, teamName }}
          teams={teams}
        />
      </>
    );
  }

  const sections: Record<ClubSection, React.ReactNode> = {
    news: (
          <SiteSection title="Noutăți">
            {posts.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Clubul nu a publicat încă noutăți.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {posts.map((p, i) => {
                  const img = clubMediaUrl(p.image_path);
                  const big = i === 0 && !!img;
                  return (
                    <Link
                      key={p.id}
                      href={`/cluburi/${club.slug}/postari/${p.id}`}
                      className={`group overflow-hidden rounded-2xl border border-subtle bg-surface shadow-sm transition hover:border-brand-300 hover:shadow ${big ? "sm:col-span-2" : ""}`}
                    >
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className={`w-full object-cover ${big ? "aspect-[2/1]" : "aspect-video"}`} loading="lazy" />
                      )}
                      <div className="p-4">
                        <p className="text-xs font-semibold text-slate-500">
                          {longDay(p.created_at)}
                          {p.team_id && teamName.get(p.team_id) ? ` · ${teamName.get(p.team_id)}` : ""}
                        </p>
                        <h3 className={`mt-1 font-bold text-navy group-hover:text-brand-700 ${big ? "text-xl" : ""}`}>{p.title}</h3>
                        {p.body && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{p.body}</p>}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </SiteSection>
          ),
    games: (
          <SiteSection title="Următoarele meciuri">
            <GameGrid games={upcoming} byDay live={live} empty="Nicio echipă a clubului nu are meciuri programate." />
          </SiteSection>
          ),
    results: (
          <SiteSection title="Rezultate recente">
            <GameGrid games={results} byDay live={live} empty="Încă nu sunt rezultate." />
          </SiteSection>
          ),
    gallery: albums.length > 0 && (
            <SiteSection title="Galerie foto">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {albums.map((al) => {
                  const inAlbum = photos.filter((p) => p.album_id === al.id);
                  if (!inAlbum.length) return null;
                  return (
                    <Link key={al.id} href={`/cluburi/${club.slug}/galerie/${al.id}`} className="group overflow-hidden rounded-2xl border border-subtle bg-surface shadow-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={clubMediaUrl(inAlbum[0].path)!} alt="" className="aspect-[4/3] w-full object-cover transition group-hover:scale-[1.02]" loading="lazy" />
                      <div className="p-3">
                        <p className="truncate text-sm font-bold text-navy">{al.title}</p>
                        <p className="text-xs text-slate-500">
                          {inAlbum.length} {inAlbum.length === 1 ? "poză" : "poze"}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </SiteSection>
          ),
  };

  return (
    <>
      <Link href="/cluburi" className="mb-3 inline-block py-1 text-sm text-slate-500">
        ← Cluburi
      </Link>

      <section
        className="relative overflow-hidden rounded-3xl shadow-xl"
        style={{ background: `linear-gradient(135deg, ${theme.deep}, ${theme.primary})`, color: theme.text }}
      >
        {cover && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0" style={{ background: `linear-gradient(to top, ${theme.deep}, ${theme.deep}b3 45%, ${theme.deep}1a)` }} />
          </>
        )}
        <div className={`relative p-5 sm:p-7 ${cover ? "pt-32 sm:pt-44" : ""}`}>
          <div className="flex items-center gap-4">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1.5 shadow-lg sm:h-24 sm:w-24">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt={`Logo ${club.name}`} className="h-full w-full object-contain" />
              ) : (
                <span className="text-2xl font-extrabold" style={{ color: theme.primary }}>{club.name?.slice(0, 2).toUpperCase()}</span>
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-wide uppercase" style={{ color: theme.kicker }}>
                Club de baschet{club.city ? ` · ${club.city}` : ""}
                {club.founded ? ` · din ${club.founded}` : ""}
              </p>
              <h1 className="font-display text-3xl leading-tight font-extrabold tracking-wide uppercase sm:text-4xl">{club.name}</h1>
              <p className="text-sm opacity-80">
                {teams.length} {teams.length === 1 ? "echipă" : "echipe"} pe FiveCourt
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-start gap-2">
            <FollowClubButton clubId={club.id} accent={theme.accent} onAccent={theme.onAccent} />
            <Social href={externalUrl(club.facebook)} label="Facebook" />
            <Social href={externalUrl(club.instagram)} label="Instagram" />
            <Social href={externalUrl(club.youtube)} label="YouTube" />
            <Social href={externalUrl(club.website)} label="Site" />
          </div>
          <p className="mt-2 text-xs opacity-80">Primiți noutățile clubului și notificări despre meciurile tuturor echipelor lui.</p>
        </div>
      </section>

      <div className="mt-2 lg:grid lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-8">
          {club.recruit_on && club.recruit_text && (
            <section className="mt-8 rounded-2xl border-2 bg-white p-5 lg:hidden" style={{ borderColor: theme.accent }}>
              <Recruit text={club.recruit_text} contact={club.recruit_contact} />
            </section>
          )}

          {order.map((key) => (
            <div key={key}>{sections[key]}</div>
          ))}
        </div>

        <aside className="space-y-4 lg:col-span-4 lg:mt-10 lg:self-start lg:sticky lg:top-20">
          {club.recruit_on && club.recruit_text && (
            <section className="hidden rounded-2xl border-2 bg-white p-5 lg:block" style={{ borderColor: theme.accent }}>
              <Recruit text={club.recruit_text} contact={club.recruit_contact} />
            </section>
          )}

          {teams.length > 0 && (
            <section className="mt-8 rounded-2xl border border-subtle bg-surface p-4 shadow-sm lg:mt-0">
              <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">Echipe</h2>
              <ul className="divide-y divide-slate-100">
                {teams.map((t) => (
                  <li key={t.team_id}>
                    <Link href={`/echipa/${t.team_id}`} className="flex items-center gap-2 py-2 text-sm hover:text-brand-700">
                      <span className="w-12 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-center text-xs font-bold text-slate-700">{t.category_code}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{t.team_name}</span>
                      <span className="text-slate-400">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(club.about || hasContact) && (
            <section className="rounded-2xl border border-subtle bg-surface p-4 shadow-sm">
              <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">Despre club</h2>
              {club.about && <Paragraphs text={club.about} className="text-sm text-slate-700" />}
              {hasContact && (
                <ul className="mt-3 space-y-1 text-sm">
                  {club.contact_phone && (
                    <li>
                      📞{" "}
                      <a href={`tel:${club.contact_phone.replace(/\s+/g, "")}`} className="font-semibold text-brand-700">
                        {club.contact_phone}
                      </a>
                    </li>
                  )}
                  {club.contact_email && (
                    <li>
                      ✉️{" "}
                      <a href={`mailto:${club.contact_email}`} className="font-semibold break-all text-brand-700">
                        {club.contact_email}
                      </a>
                    </li>
                  )}
                  {club.website && (
                    <li>
                      🌐{" "}
                      <a href={externalUrl(club.website)!} target="_blank" rel="noreferrer" className="font-semibold break-all text-brand-700">
                        {club.website.replace(/^https?:\/\//, "")}
                      </a>
                    </li>
                  )}
                </ul>
              )}
            </section>
          )}

          {sponsors.length > 0 && (
            <section className="rounded-2xl border border-subtle bg-surface p-4 shadow-sm">
              <h2 className="mb-3 text-sm font-bold tracking-wide text-slate-500 uppercase">Sponsori și parteneri</h2>
              <div className="grid grid-cols-2 gap-2">
                {sponsors.map((sp) => {
                  const img = clubMediaUrl(sp.logo_path);
                  const inner = img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt={sp.name} className="h-12 w-full object-contain" />
                  ) : (
                    <span className="text-sm font-semibold text-navy">{sp.name}</span>
                  );
                  const cls = "flex min-h-16 items-center justify-center rounded-xl border border-slate-100 bg-white p-2 text-center";
                  const href = externalUrl(sp.url);
                  return href ? (
                    <a key={sp.id} href={href} target="_blank" rel="noreferrer sponsored" className={`${cls} hover:border-brand-300`} title={sp.name}>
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

          <ClubInstall clubName={club.name ?? "Clubul"} color={theme.primary} textColor={theme.text} />

          <section className="rounded-2xl border border-subtle bg-surface p-4 shadow-sm">
            <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">Trimite pagina</h2>
            <ShareButtons url={url} title={club.name ?? ""} text={`${club.name}: noutăți, meciuri, rezultate și poze.`} />
          </section>
        </aside>
      </div>
    </>
  );
}

function Recruit({ text, contact }: { text: string; contact: string | null }) {
  return (
    <>
      <p className="text-xs font-bold tracking-wide text-court-orange-strong uppercase">Înscrieri deschise</p>
      <h2 className="font-display text-2xl leading-tight font-extrabold tracking-wide text-navy uppercase">🏀 Vino la baschet!</h2>
      <Paragraphs text={text} className="mt-2 text-sm text-slate-700" />
      {contact && <p className="mt-3 text-sm font-semibold text-navy">Contact: {contact}</p>}
    </>
  );
}
