import Link from "next/link";
import { Badge, Card, Empty, PageTitle } from "@/components/ui";
import { requireMaster } from "@/lib/auth";
import { CONTACT_TOPICS, isContactTopic } from "@/lib/contact";
import { formatDateTime } from "@/lib/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { toggleContactMessage } from "./actions";

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1.5 ${active ? "border-brand-900 bg-brand-900 text-white" : "border-subtle bg-surface"}`;

/** Owner only: messages from the public contact form, newest first; unanswered by default. */
export default async function ContactMessagesPage({ searchParams }: PageProps<"/admin/contact">) {
  await requireMaster();
  const sp = await searchParams;
  const all = sp.toate === "1";
  const topic = isContactTopic(sp.subiect) ? sp.subiect : "";

  const supabase = await createSupabaseServer();
  let q = supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200);
  if (!all) q = q.is("answered_at", null);
  if (topic) q = q.eq("topic", topic);
  const { data } = await q;
  const items = data ?? [];
  const href = (p: { toate?: boolean; subiect?: string }) => {
    const s = new URLSearchParams();
    if (p.toate) s.set("toate", "1");
    if (p.subiect) s.set("subiect", p.subiect);
    return `/admin/contact${s.size ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageTitle sub="Mesaje trimise din pagina publică „Contact”. Promisiunea de pe site: răspuns în 1–2 zile lucrătoare.">
        Mesaje de contact
      </PageTitle>
      <div className="mb-2 flex flex-wrap gap-2 text-sm">
        <Link href={href({ subiect: topic })} className={chip(!all)}>
          De răspuns
        </Link>
        <Link href={href({ toate: true, subiect: topic })} className={chip(all)}>
          Toate
        </Link>
      </div>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={href({ toate: all })} className={chip(!topic)}>
          Toate subiectele
        </Link>
        {Object.entries(CONTACT_TOPICS).map(([k, t]) => (
          <Link key={k} href={href({ toate: all, subiect: k })} className={chip(topic === k)}>
            {t.short}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <Empty>{all ? "Niciun mesaj încă." : "Niciun mesaj fără răspuns. 🎉"}</Empty>
      ) : (
        <div className="space-y-3">
          {items.map((m) => (
            <Card key={m.id} className={m.answered_at ? "opacity-60" : ""}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={m.topic === "organizer" ? "amber" : m.topic === "support" ? "red" : "blue"}>
                  {isContactTopic(m.topic) ? CONTACT_TOPICS[m.topic].short : m.topic}
                </Badge>
                <span className="font-semibold">{m.name}</span>
                {m.organisation && <span className="text-slate-600">· {m.organisation}</span>}
                <span className="text-slate-500 tabular-nums">{formatDateTime(m.created_at)}</span>
                {m.user_id && <Badge>are cont</Badge>}
                {m.answered_at && <Badge tone="green">Răspuns</Badge>}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                <a href={`mailto:${m.email}`} className="font-semibold text-brand-700 underline">
                  {m.email}
                </a>
                {m.phone && (
                  <a href={`tel:${m.phone}`} className="text-brand-700 underline">
                    {m.phone}
                  </a>
                )}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{m.message}</p>
              <form action={toggleContactMessage} className="mt-3">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="answered" value={m.answered_at ? "0" : "1"} />
                <button className="min-h-10 rounded-lg border border-subtle px-3 text-sm font-semibold text-slate-700 hover:bg-subtle-fill">
                  {m.answered_at ? "Redeschide" : "✓ Am răspuns"}
                </button>
              </form>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
