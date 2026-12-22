import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareButtons } from "@/components/public/share-buttons";
import { clubMediaUrl } from "@/lib/club-media";
import { formatDate } from "@/lib/format";
import { siteOrigin } from "@/lib/site-url";
import { createSupabasePublic } from "@/lib/supabase/public";
import { getClub } from "../../../club-data";
import { Lightbox } from "./lightbox";

async function load(slug: string, albumId: string) {
  const club = await getClub(slug);
  if (!club || !/^[0-9a-f-]{36}$/i.test(albumId)) return null;
  const supabase = createSupabasePublic();
  const [{ data: album }, { data: photos }] = await Promise.all([
    supabase.from("club_albums").select("*").eq("id", albumId).eq("club_id", club.id).maybeSingle(),
    supabase.from("club_photos").select("id, path").eq("album_id", albumId).order("created_at"),
  ]);
  if (!album) return null;
  return { club, album, photos: photos ?? [] };
}

export async function generateMetadata({ params }: PageProps<"/cluburi/[slug]/galerie/[albumId]">): Promise<Metadata> {
  const { slug, albumId } = await params;
  const data = await load(slug, albumId);
  if (!data) return { title: "Galerie" };
  const first = clubMediaUrl(data.photos[0]?.path);
  return {
    title: data.album.title,
    description: `Poze: ${data.album.title}, ${data.club.name}.`,
    openGraph: { title: data.album.title, images: first ? [{ url: first }] : undefined },
  };
}

/** One photo album of a club. */
export default async function AlbumPage({ params }: PageProps<"/cluburi/[slug]/galerie/[albumId]">) {
  const { slug, albumId } = await params;
  const data = await load(slug, albumId);
  if (!data) notFound();
  const { club, album, photos } = data;
  const url = `${await siteOrigin()}/cluburi/${club.slug}/galerie/${album.id}`;
  return (
    <>
      <Link href={`/cluburi/${club.slug}`} className="mb-3 inline-block py-1 text-sm text-slate-500">
        ← {club.name}
      </Link>
      <h1
        className={`leading-tight uppercase ${club.page_style === "sport" ? "font-sport text-5xl tracking-wide sm:text-6xl" : "font-display text-3xl font-extrabold tracking-wide text-brand-900 sm:text-4xl"}`}
        style={club.page_style === "sport" ? { color: "var(--club-a)" } : undefined}
      >
        {album.title}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        {album.taken_on ? `${formatDate(album.taken_on)} · ` : ""}
        {photos.length} {photos.length === 1 ? "poză" : "poze"}
      </p>
      <div className="mt-5">
        <Lightbox photos={photos.map((p) => ({ id: p.id, url: clubMediaUrl(p.path)! }))} />
      </div>
      <div className="mt-6">
        <ShareButtons url={url} title={album.title} text={`Poze: ${album.title} (${club.name})`} />
      </div>
    </>
  );
}
