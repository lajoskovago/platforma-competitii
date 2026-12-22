import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Paragraphs } from "@/components/public/rich-text";
import { ShareButtons } from "@/components/public/share-buttons";
import { clubMediaUrl } from "@/lib/club-media";
import { clubLogoUrl, longDay } from "@/lib/public-site";
import { siteOrigin } from "@/lib/site-url";
import { createSupabasePublic } from "@/lib/supabase/public";
import { getClub } from "../../../club-data";
import { ReportForm } from "../../../report-form";

async function load(slug: string, id: string) {
  const club = await getClub(slug);
  if (!club || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = createSupabasePublic();
  const { data: post } = await supabase.from("club_posts").select("*").eq("id", id).eq("club_id", club.id).maybeSingle();
  if (!post) return null;
  const { data: team } = post.team_id
    ? await supabase.from("public_teams").select("team_id, team_name, category_code").eq("team_id", post.team_id).maybeSingle()
    : { data: null };
  return { club, post, team };
}

export async function generateMetadata({ params }: PageProps<"/cluburi/[slug]/postari/[id]">): Promise<Metadata> {
  const { slug, id } = await params;
  const data = await load(slug, id);
  if (!data) return { title: "Postare" };
  const { club, post } = data;
  const url = `${await siteOrigin()}/cluburi/${club.slug}/postari/${post.id}`;
  const description = post.body ? post.body.replace(/\s+/g, " ").slice(0, 180) : `Noutăți de la ${club.name}`;
  const image = clubMediaUrl(post.image_path) ?? clubMediaUrl(club.cover_path) ?? clubLogoUrl(club.logo_path);
  return {
    title: post.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, siteName: club.name ?? "FiveCourt", locale: "ro_RO", title: post.title, description, publishedTime: post.created_at, images: image ? [{ url: image }] : undefined },
  };
}

/** One club post. */
export default async function ClubPostPage({ params }: PageProps<"/cluburi/[slug]/postari/[id]">) {
  const { slug, id } = await params;
  const data = await load(slug, id);
  if (!data) notFound();
  const { club, post, team } = data;
  const image = clubMediaUrl(post.image_path);
  const logo = clubLogoUrl(club.logo_path);
  const url = `${await siteOrigin()}/cluburi/${club.slug}/postari/${post.id}`;

  return (
    <article className="mx-auto max-w-3xl">
      <Link href={`/cluburi/${club.slug}`} className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800">
        ←
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="h-6 w-6 rounded-full border border-slate-200 bg-white object-contain p-0.5" />
        )}
        {club.name}
      </Link>
      <p className="mt-4 text-sm font-semibold text-slate-500">
        {longDay(post.created_at)}
        {team && (
          <>
            {" · "}
            <Link href={`/echipa/${team.team_id}`} className="text-brand-700 hover:underline">
              {team.category_code} {team.team_name}
            </Link>
          </>
        )}
      </p>
      <h1
        className={`mt-1 leading-tight uppercase ${club.page_style === "sport" ? "font-sport text-5xl tracking-wide sm:text-6xl" : "font-display text-3xl font-extrabold tracking-wide text-brand-900 sm:text-4xl"}`}
        style={club.page_style === "sport" ? { color: "var(--club-a)" } : undefined}
      >
        {post.title}
      </h1>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="mt-5 w-full rounded-2xl border border-slate-200 object-cover" />
      )}
      {post.body && <Paragraphs text={post.body} className="mt-5 text-slate-800" />}
      <div className="mt-8 border-t border-slate-200 pt-5">
        <ShareButtons url={url} title={post.title} text={`${club.name}: ${post.title}`} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/cluburi/${club.slug}`} className="text-sm font-semibold text-brand-700">
          Toate noutățile clubului →
        </Link>
        <ReportForm postId={post.id} />
      </div>
      <p className="mt-6 text-xs text-slate-400">Postare publicată de club. FiveCourt nu răspunde de conținutul ei.</p>
    </article>
  );
}
