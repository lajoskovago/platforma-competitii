import Link from "next/link";
import { Badge, Card, LinkButton, PageTitle } from "@/components/ui";
import { requireNewsEditor } from "@/lib/auth";
import { longDay, type News } from "@/lib/public-site";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Admin: the news of the public site. */
export default async function AdminNewsPage() {
  await requireNewsEditor();
  const supabase = await createSupabaseServer();
  const { data } = await supabase.from("news").select("*").order("published_at", { ascending: false });
  const news = (data ?? []) as News[];
  const now = new Date().toISOString();

  return (
    <>
      <PageTitle
        sub={
          <>
            Apar pe prima pagină a{" "}
            <Link href="/stiri" className="text-brand-700 underline">
              site-ului public
            </Link>
            .
          </>
        }
      >
        Știri
      </PageTitle>
      <LinkButton href="/admin/stiri/nou" full>
        + Știre nouă
      </LinkButton>
      <Card className="mt-4 divide-y divide-slate-100 p-0!">
        {news.map((n) => (
          <Link key={n.id} href={`/admin/stiri/${n.id}`} className="block px-4 py-3 active:bg-slate-50">
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium">{n.title}</span>
              {!n.published ? (
                <Badge>ciornă</Badge>
              ) : n.published_at > now ? (
                <Badge tone="amber">programată</Badge>
              ) : (
                <Badge tone="green">publicată</Badge>
              )}
            </div>
            <div className="text-xs text-slate-500">{longDay(n.published_at)}</div>
          </Link>
        ))}
        {news.length === 0 && <p className="px-4 py-3 text-sm text-slate-500">Nicio știre încă.</p>}
      </Card>
    </>
  );
}
