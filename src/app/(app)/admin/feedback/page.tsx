import Link from "next/link";
import { Badge, Card, Empty, PageTitle } from "@/components/ui";
import { requireMaster } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { getNames } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";
import { toggleFeedback } from "./actions";

/** Owner only: messages sent with "Trimite feedback", newest first; open ones by default. */
export default async function FeedbackPage({ searchParams }: PageProps<"/admin/feedback">) {
  await requireMaster();
  const sp = await searchParams;
  const showResolved = sp.toate === "1";

  const supabase = await createSupabaseServer();
  let q = supabase.from("feedback").select("*").order("created_at", { ascending: false }).limit(200);
  if (!showResolved) q = q.is("resolved_at", null);
  const { data } = await q;
  const items = data ?? [];
  const names = await getNames(items.map((f) => f.user_id));

  return (
    <>
      <PageTitle sub="Mesaje trimise din aplicație cu „Trimite feedback”">Feedback</PageTitle>
      <div className="mb-4 flex gap-2 text-sm">
        <Link
          href="/admin/feedback"
          className={`rounded-full border px-3 py-1.5 ${!showResolved ? "border-brand-900 bg-brand-900 text-white" : "border-subtle bg-surface"}`}
        >
          De rezolvat
        </Link>
        <Link
          href="/admin/feedback?toate=1"
          className={`rounded-full border px-3 py-1.5 ${showResolved ? "border-brand-900 bg-brand-900 text-white" : "border-subtle bg-surface"}`}
        >
          Toate
        </Link>
      </div>

      {items.length === 0 ? (
        <Empty>{showResolved ? "Niciun mesaj încă." : "Nimic de rezolvat. 🎉"}</Empty>
      ) : (
        <div className="space-y-3">
          {items.map((f) => (
            <Card key={f.id} className={f.resolved_at ? "opacity-60" : ""}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={f.kind === "bug" ? "red" : "blue"}>{f.kind === "bug" ? "🐞 Ceva nu merge" : "💡 Idee"}</Badge>
                <span className="font-semibold">{(f.user_id && names.get(f.user_id)) || "Cont șters"}</span>
                <span className="text-slate-500 tabular-nums">{formatDateTime(f.created_at)}</span>
                {f.resolved_at && <Badge tone="green">Rezolvat</Badge>}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{f.message}</p>
              <div className="mt-2 space-y-0.5 text-xs text-slate-500">
                {f.page && (
                  <p>
                    Pagina:{" "}
                    <Link href={f.page} className="underline">
                      {f.page}
                    </Link>
                  </p>
                )}
                {f.device && <p className="break-all">Dispozitiv: {f.device}</p>}
              </div>
              <form action={toggleFeedback} className="mt-3">
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="resolve" value={f.resolved_at ? "0" : "1"} />
                <button className="min-h-10 rounded-lg border border-subtle px-3 text-sm font-semibold text-slate-700 hover:bg-subtle-fill">
                  {f.resolved_at ? "Redeschide" : "✓ Marchează rezolvat"}
                </button>
              </form>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
