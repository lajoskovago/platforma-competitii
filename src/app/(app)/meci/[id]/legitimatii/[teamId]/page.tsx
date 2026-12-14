import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EidCards } from "@/components/eid-cards";
import { PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadEidCards } from "@/lib/eid-cards";
import { isoToBucharest } from "@/lib/format";
import { sideName } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Legitimațiile listei" };

/** FRB eID cards of a team's list for a game: the team's coaches and club, the game's officials, admins. */
export default async function GameListCardsPage({ params, searchParams }: PageProps<"/meci/[id]/legitimatii/[teamId]">) {
  const { id, teamId } = await params;
  const force = (await searchParams).reincarca === "1";
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { data: official } = await supabase.rpc("is_game_official", { p_game_id: id });
  if (!user.isAdmin && !official && !user.teamIds.has(teamId)) notFound();

  const [{ data: g }, { data: rows }] = await Promise.all([
    supabase
      .from("games")
      .select(
        "starts_at, home_team_id, away_team_id, home_label, away_label, home_external, away_external, home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("game_rosters").select("player_id, jersey_number, is_captain").eq("game_id", id).eq("team_id", teamId),
  ]);
  if (!g) notFound();
  const side = g.home_team_id === teamId ? "home" : g.away_team_id === teamId ? "away" : null;
  if (!side) notFound();
  const cards = await loadEidCards(rows ?? [], force);

  return (
    <>
      <PageTitle sub={`${sideName(g, "home", g.home)} – ${sideName(g, "away", g.away)}`}>
        Legitimații · {sideName(g, side, side === "home" ? g.home : g.away)}
      </PageTitle>
      <div className="mb-2 flex items-center justify-between text-sm">
        <Link href={`/meci/${id}`} className="py-1 text-slate-500">
          ← Înapoi la meci
        </Link>
        <Link href={`/meci/${id}/legitimatii/${teamId}?reincarca=1`} className="py-1 font-semibold text-brand-700">
          ↻ Reîncarcă de la FRB
        </Link>
      </div>
      {cards.length === 0 ? (
        <p className="text-sm text-slate-500">Echipa nu are încă lista de jucători pentru acest meci.</p>
      ) : (
        <EidCards cards={cards} gameDay={isoToBucharest(g.starts_at).date} listKey={`game:${id}:${teamId}`} />
      )}
    </>
  );
}
