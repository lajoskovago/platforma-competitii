import { notFound } from "next/navigation";
import { ConsentText } from "@/components/consent-text";
import { Card, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { fullName } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";
import { ConsentForm } from "./consent-form";

/** The parent signs the agreement on the coach's phone (or the adult player, his own). */
export default async function PlayerConsentPage({ params }: PageProps<"/jucatori/[id]/acord">) {
  const { id } = await params;
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data: p } = await supabase
    .from("players")
    .select("id, first_name, last_name, birth_date, club_id, club:clubs(name)")
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();
  const { data: canEdit } = await supabase.rpc("can_manage_club_players", { p_club_id: p.club_id });
  if (!canEdit) notFound();

  const adult = !!p.birth_date && new Date(p.birth_date) <= new Date(new Date().setFullYear(new Date().getFullYear() - 18));
  return (
    <>
      <PageTitle back={`/jucatori/${p.id}`} sub="Dați telefonul părintelui: citește, completează și semnează.">
        Acordul părintelui
      </PageTitle>
      <Card>
        <ConsentText club={p.club?.name} player={fullName(p)} />
      </Card>
      <Card className="mt-3">
        <ConsentForm playerId={p.id} adult={adult} />
      </Card>
    </>
  );
}
