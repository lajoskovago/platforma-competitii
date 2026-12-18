import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, PageTitle, SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { formatDateTime } from "@/lib/format";
import { getNames } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createPracticeSheet, deletePracticeSheet } from "../../foaie/actions";

export default async function PracticeSheetsPage() {
  const user = await requireUser();
  if (!user.isOfficial && !user.isAdmin) redirect(APP_HOME);
  const supabase = await createSupabaseServer();
  const { data: sheets } = await supabase
    .from("scoresheets")
    .select("id, created_at, created_by, status, period, sheet_events(kind, side, points)")
    .eq("is_practice", true)
    .order("created_at", { ascending: false })
    .limit(30);
  const names = await getNames((sheets ?? []).map((s) => s.created_by));

  return (
    <>
      <PageTitle sub="Pentru arbitri și oficialii de masă: învățați foaia de joc digitală">Meci de test</PageTitle>
      <Card className="space-y-2 text-sm text-slate-700">
        <p>
          Meciul de test are două echipe inventate, cu câte 10 jucători. Nu apare nicăieri pe site și nu contează în
          clasamente.
        </p>
        <p>
          Încercați de pe mai multe telefoane deodată: deschideți același meci de test pe telefonul unui coleg; ce
          introduce unul apare în câteva secunde și la celălalt.
        </p>
        <ActionForm action={createPracticeSheet}>
          <SubmitButton>Începe un meci de test nou</SubmitButton>
        </ActionForm>
      </Card>

      <SectionTitle>Meciuri de test ({sheets?.length ?? 0})</SectionTitle>
      {!sheets?.length ? (
        <Card>
          <p className="text-sm text-slate-500">Niciun meci de test încă.</p>
        </Card>
      ) : (
        <Card className="divide-y divide-slate-100 p-0!">
          {sheets.map((s) => {
            const pts = (side: string) => s.sheet_events.filter((e) => e.kind === "score" && e.side === side).reduce((a, e) => a + (e.points ?? 0), 0);
            return (
              <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                <Link href={`/foaie/${s.id}`} className="min-w-0 flex-1">
                  <span className="block font-medium">
                    Albă {pts("home")} – {pts("away")} Neagră
                    {s.status === "ended" && <span className="ml-2 text-xs text-emerald-700">încheiat</span>}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {names.get(s.created_by ?? "") ?? "—"} · {formatDateTime(s.created_at)}
                  </span>
                </Link>
                <Link href={`/foaie/${s.id}`} className="min-h-10 rounded-lg bg-court-orange-strong hover:bg-court-orange-strong-hover px-3 py-2 text-sm font-bold text-white">
                  Deschide
                </Link>
                <a href={`/foaie/${s.id}/pdf`} className="min-h-10 rounded-lg px-2 py-2 text-sm text-slate-700 underline">
                  PDF
                </a>
                {(s.created_by === user.id || user.isAdmin) && (
                  <ActionForm action={deletePracticeSheet} className="" confirm="Ștergeți acest meci de test?">
                    <input type="hidden" name="sheet_id" value={s.id} />
                    <button className="min-h-10 rounded-lg px-2 text-sm text-red-700">Șterge</button>
                  </ActionForm>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}
