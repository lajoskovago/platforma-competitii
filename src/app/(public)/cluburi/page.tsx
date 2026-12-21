import type { Metadata } from "next";
import Link from "next/link";
import { clubLogoUrl } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

export const metadata: Metadata = {
  title: "Cluburi",
  description: "Cluburile de baschet pe FiveCourt: noutăți, echipe, meciuri, poze și înscrieri.",
};

/** All clubs with teams on the public site (or a page of their own), by city. */
export default async function ClubsDirectory() {
  const supabase = createSupabasePublic();
  const [{ data: clubs }, { data: teams }] = await Promise.all([
    supabase.from("public_clubs").select("id, slug, name, city, logo_path, page_updated_at, recruit_on").order("name"),
    supabase.from("public_teams").select("club_id"),
  ]);
  const teamCount = new Map<string, number>();
  for (const t of teams ?? []) if (t.club_id) teamCount.set(t.club_id, (teamCount.get(t.club_id) ?? 0) + 1);
  const shown = (clubs ?? []).filter((c) => c.id && c.slug && (teamCount.has(c.id) || c.page_updated_at));
  const cities = [...new Set(shown.map((c) => c.city || "Alte localități"))].sort((a, b) => a.localeCompare(b, "ro"));

  return (
    <>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">Cluburi</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        Pagina fiecărui club: noutăți, echipe, meciuri, poze și înscrieri pentru copii.
      </p>
      {cities.map((city) => (
        <section key={city} className="mt-8">
          <h2 className="mb-3 text-sm font-bold tracking-wide text-slate-500 uppercase">{city}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown
              .filter((c) => (c.city || "Alte localități") === city)
              .map((c) => {
                const logo = clubLogoUrl(c.logo_path);
                const n = teamCount.get(c.id!) ?? 0;
                return (
                  <Link
                    key={c.id}
                    href={`/cluburi/${c.slug}`}
                    className="flex items-center gap-3 rounded-2xl border border-subtle bg-surface p-3 shadow-sm transition hover:border-brand-300 hover:shadow"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white">
                      {logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logo} alt="" className="h-full w-full object-contain p-1" />
                      ) : (
                        <span className="text-sm font-extrabold text-brand-800">{c.name!.slice(0, 2).toUpperCase()}</span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-navy">{c.name}</span>
                      <span className="block text-xs text-slate-500">
                        {n} {n === 1 ? "echipă" : "echipe"}
                        {c.recruit_on ? " · 🏀 înscrieri deschise" : ""}
                      </span>
                    </span>
                    <span className="text-brand-700">›</span>
                  </Link>
                );
              })}
          </div>
        </section>
      ))}
    </>
  );
}
