import type { Metadata } from "next";
import { createSupabasePublic } from "@/lib/supabase/public";
import { TeamSearch } from "./team-search";

export const metadata: Metadata = {
  title: "Caută echipa",
  description: "Găsește echipa sau clubul și vezi programul, rezultatele și notificările.",
};

/** Search by team, club or city: results as you type. */
export default async function SearchPage({ searchParams }: PageProps<"/cauta">) {
  const q = ((await searchParams) as Record<string, string | undefined>).q ?? "";
  const { data } = await createSupabasePublic()
    .from("public_teams")
    .select("team_id, team_name, club_id, club_name, club_city, category_code, category_scope, category_sort")
    .order("category_sort");
  return (
    <>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">
        Caută echipa
      </h1>
      <p className="mt-2 text-sm text-slate-600">Scrieți numele echipei, al clubului sau orașul.</p>
      <TeamSearch teams={data ?? []} initial={q} />
    </>
  );
}
