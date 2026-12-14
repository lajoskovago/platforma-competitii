import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EidCards } from "@/components/eid-cards";
import { PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadEidCards } from "@/lib/eid-cards";
import { createSupabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Legitimațiile listei" };

/** FRB eID cards of a coach's own list (games not on the platform). */
export default async function TeamListCardsPage({ params, searchParams }: PageProps<"/echipe/[id]/liste/[listId]/legitimatii">) {
  const { id, listId } = await params;
  const force = (await searchParams).reincarca === "1";
  await requireUser();
  const supabase = await createSupabaseServer();
  const [{ data: list }, { data: rows }] = await Promise.all([
    supabase.from("team_lists").select("id, team_id, opponent, game_date").eq("id", listId).eq("team_id", id).maybeSingle(),
    supabase.from("team_list_players").select("player_id, jersey_number, is_captain").eq("list_id", listId),
  ]);
  if (!list) notFound();
  const cards = await loadEidCards(rows ?? [], force);

  return (
    <>
      <PageTitle sub={`vs ${list.opponent}`}>Legitimațiile listei</PageTitle>
      <div className="mb-2 flex items-center justify-between text-sm">
        <Link href={`/echipe/${id}/liste/${listId}`} className="py-1 text-slate-500">
          ← Înapoi la listă
        </Link>
        <Link href={`/echipe/${id}/liste/${listId}/legitimatii?reincarca=1`} className="py-1 font-semibold text-brand-700">
          ↻ Reîncarcă de la FRB
        </Link>
      </div>
      {cards.length === 0 ? (
        <p className="text-sm text-slate-500">Lista nu are jucători.</p>
      ) : (
        <EidCards cards={cards} gameDay={list.game_date} listKey={`list:${listId}`} />
      )}
    </>
  );
}
