import { ChampionshipSwitch } from "@/components/public/site-nav";
import Link from "next/link";
import { upcomingCutoff } from "@/lib/format";
import { shortDay } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

export const metadata = {
  title: `Campionate regionale`,
  description: "Grupele, clasamentele și rezultatele campionatelor regionale de baschet.",
};

/** All regional championships, each with its current tournament and progress. */
export default async function RegionalPage() {
  const supabase = createSupabasePublic();
  const [{ data: groups }, { data: games }] = await Promise.all([
    supabase.from("public_groups").select("group_id, category_code, category_name, category_sort, tournament_name, tournament_number").limit(2000),
    supabase
      .from("public_games")
      .select("category_code, tournament_number, is_done, starts_at")
      .eq("category_scope", "regional")
      .eq("competition", "regional")
      .limit(5000),
  ]);

  const now = new Date(upcomingCutoff()).toISOString();
  const byCategory = new Map<string, NonNullable<typeof groups>>();
  for (const g of groups ?? []) byCategory.set(g.category_code!, [...(byCategory.get(g.category_code!) ?? []), g]);

  const championships = [...byCategory.values()]
    .map((list) => {
      const latest = Math.max(...list.map((g) => g.tournament_number ?? 1));
      const current = list.filter((g) => (g.tournament_number ?? 1) === latest);
      const tGames = (games ?? []).filter((x) => x.category_code === list[0].category_code && x.tournament_number === latest);
      const next = tGames.filter((x) => !x.is_done && x.starts_at! >= now).sort((a, b) => a.starts_at!.localeCompare(b.starts_at!))[0];
      return {
        code: list[0].category_code!,
        name: list[0].category_name!,
        sort: list[0].category_sort ?? 0,
        tournament: current[0].tournament_name,
        groups: current.length,
        played: tGames.filter((x) => x.is_done).length,
        total: tGames.length,
        next: next?.starts_at ?? null,
      };
    })
    .sort((a, b) => a.sort - b.sort);

  return (
    <>
      <ChampionshipSwitch active="regional" />
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">Campionate regionale</h1>
      <p className="mt-1 text-sm text-slate-500">Alegeți categoria pentru grupe, clasamente și rezultate.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {championships.map((c) => {
          const pct = c.total ? Math.round((c.played / c.total) * 100) : 0;
          return (
            <Link
              key={c.code}
              href={`/campionat/${c.code}`}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-3xl font-extrabold tracking-tight text-slate-900">{c.code}</div>
                  <div className="text-sm text-slate-500">{c.name}</div>
                </div>
                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">{c.tournament}</span>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {c.groups} {c.groups === 1 ? "grupă" : "grupe"}
                </span>
                <span>
                  {c.total ? `${c.played} / ${c.total} meciuri jucate` : "Programul nu este publicat"}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">
                  {c.next ? (
                    <>
                      Următorul meci: <span className="font-medium capitalize text-slate-900">{shortDay(c.next)}</span>
                    </>
                  ) : c.total && c.played === c.total ? (
                    "Turneu încheiat"
                  ) : (
                    " "
                  )}
                </span>
                <span className="font-semibold text-brand-700 transition group-hover:translate-x-0.5">Vezi →</span>
              </div>
            </Link>
          );
        })}
      </div>
      {championships.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          Grupele campionatelor nu sunt publicate încă.
        </p>
      )}
    </>
  );
}
