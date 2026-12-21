import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandHeader, SponsorStrip } from "@/components/public/championship-brand";
import { GameGrid } from "@/components/public/game-card";
import { brandAssetUrl } from "@/lib/competitions";
import { upcomingCutoff } from "@/lib/format";
import { getLiveScores, type PublicGame } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

async function load(slug: string) {
  const supabase = createSupabasePublic();
  const { data: org } = await supabase.from("public_organisers").select("*").eq("slug", slug).maybeSingle();
  return { supabase, org };
}

export async function generateMetadata({ params }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const { org } = await load(slug);
  if (!org) return {};
  return { title: `${org.name} – campionate, rezultate și program`, description: org.about?.slice(0, 160) ?? undefined };
}

/** Public page of an outside organiser: its competitions, next games and sponsors. */
export default async function OrganiserPublicPage({ params }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const { supabase, org } = await load(slug);
  if (!org) notFound();

  const [{ data: comps }, { data: sponsors }, { data: gamesData }, live] = await Promise.all([
    supabase.from("public_competitions").select("*").eq("organiser", org.code!).order("sort_order").order("name"),
    supabase.from("public_sponsors").select("*").eq("organiser", org.code!).is("competition_id", null).order("position"),
    supabase
      .from("public_games")
      .select("*")
      .eq("organiser_slug", slug)
      .eq("is_done", false)
      .gte("starts_at", new Date(upcomingCutoff()).toISOString())
      .order("starts_at")
      .limit(8),
    getLiveScores(),
  ]);

  return (
    <>
      <BrandHeader banner={org.banner_path} logo={org.logo_path} kicker="Organizator" title={org.name!} accent={org.accent}>
        {org.website && (
          <a href={org.website} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm text-slate-500 underline">
            {org.website.replace(/^https:\/\//, "")}
          </a>
        )}
      </BrandHeader>

      {org.about && <p className="mt-4 whitespace-pre-line text-slate-700">{org.about}</p>}

      <section className="mt-8">
        <h2 className="mb-3 font-display text-2xl font-extrabold text-navy">Competiții</h2>
        {(comps ?? []).length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Competițiile apar aici imediat ce sunt publicate.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(comps ?? []).map((c) => (
              <li key={c.id}>
                <Link
                  href={`/c/${slug}/${c.slug}`}
                  className="flex items-center gap-3 rounded-2xl border border-subtle bg-surface p-4 shadow-sm hover:border-slate-300"
                  style={{ borderLeft: `6px solid ${c.accent ?? org.accent ?? "#FF5E1A"}` }}
                >
                  {c.logo_path && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={brandAssetUrl(c.logo_path)!} alt="" className="h-12 w-12 shrink-0 object-contain" />
                  )}
                  <span className="min-w-0">
                    <span className="block font-display text-lg font-bold text-navy">{c.name}</span>
                    <span className="text-xs text-slate-500">
                      Sezonul {c.season}
                      {c.status === "finished" && " · încheiată"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(gamesData ?? []).length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-2xl font-extrabold text-navy">Următoarele meciuri</h2>
          <GameGrid games={(gamesData ?? []) as PublicGame[]} live={live} empty="" />
        </section>
      )}

      <SponsorStrip sponsors={sponsors ?? []} />
    </>
  );
}
