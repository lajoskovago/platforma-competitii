import Link from "next/link";
import { Card, Empty, SectionTitle } from "@/components/ui";
import type { CurrentUser } from "@/lib/auth";
import { formatDateTime, upcomingCutoff } from "@/lib/format";
import { sideName } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * The user's national teams (coach or club manager): next game and the team's lists.
 * Shown on top of the national games list.
 */
export async function MyNationalTeams({ user }: { user: CurrentUser }) {
  const ids = [...user.nationalTeamIds];
  if (!ids.length) {
    if (!user.managedClubIds.length || user.isAdmin) return null;
    return (
      <div className="mb-4">
        <Empty>
          Clubul nu are încă echipe în Campionatul Național.{" "}
          <Link href="/club" className="font-semibold text-orange-700 underline">
            Adăugați-le din „Clubul meu”
          </Link>
          .
        </Empty>
      </div>
    );
  }
  const supabase = await createSupabaseServer();
  const list = ids.join(",");
  const [{ data: teams }, { data: games }] = await Promise.all([
    supabase
      .from("teams")
      .select("id, name, club:clubs(name), category:categories(name, sort_order)")
      .in("id", ids),
    supabase
      .from("games")
      .select(
        "id, starts_at, home_team_id, away_team_id, home_label, away_label, home_external, away_external, home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name)",
      )
      .eq("competition", "national")
      .gte("starts_at", new Date(upcomingCutoff()).toISOString())
      .or(`home_team_id.in.(${list}),away_team_id.in.(${list})`)
      .order("starts_at"),
  ]);
  const sorted = [...(teams ?? [])].sort(
    (a, b) => (a.category?.sort_order ?? 0) - (b.category?.sort_order ?? 0) || a.name.localeCompare(b.name, "ro"),
  );

  return (
    <>
      <SectionTitle>Echipele mele în Campionatul Național</SectionTitle>
      <div className="mb-2 space-y-3">
        {sorted.map((t) => {
          const next = (games ?? []).find((g) => g.home_team_id === t.id || g.away_team_id === t.id);
          return (
            <Card key={t.id}>
              <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Național {t.category?.name}</div>
              <div className="text-lg font-semibold leading-snug">{t.name}</div>
              <div className="text-sm text-slate-500">{t.club?.name}</div>
              {next ? (
                <Link href={`/meci/${next.id}`} className="mt-3 block rounded-lg border border-slate-200 p-3 active:bg-slate-50">
                  <div className="text-xs text-slate-500">Următorul meci · {formatDateTime(next.starts_at)}</div>
                  <div className="font-medium">
                    {sideName(next, "home", next.home)} – {sideName(next, "away", next.away)}
                  </div>
                </Link>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Niciun meci viitor adăugat.</p>
              )}
              <Link
                href={`/echipe/${t.id}/liste`}
                className="mt-3 flex min-h-11 items-center justify-between rounded-lg border border-slate-200 px-3 text-sm font-medium text-orange-700 active:bg-slate-50"
              >
                📋 Liste de joc (meciuri din afara platformei)
                <span className="text-slate-400">›</span>
              </Link>
            </Card>
          );
        })}
      </div>
      <SectionTitle>Meciuri</SectionTitle>
    </>
  );
}
