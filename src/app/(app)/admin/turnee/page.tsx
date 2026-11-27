import Link from "next/link";
import { Badge, Card, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { RULES_T2 } from "@/lib/next-round";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Admin: forming the groups of Turneul 2 from Turneul 1, per regional category. */
export default async function NextTournamentsPage() {
  await requireAdmin();
  const supabase = await createSupabaseServer();
  const [{ data: categories }, { data: t2 }] = await Promise.all([
    supabase.from("categories").select("id, code, name").eq("scope", "regional").order("sort_order"),
    supabase.from("tournaments").select("category_id, groups(id)").eq("number", 2),
  ]);
  const t2Groups = (categoryId: string) => t2?.find((t) => t.category_id === categoryId)?.groups.length ?? 0;

  return (
    <>
      <PageTitle back="/admin" sub="Grupele se formează din clasamentele Turneului 1, după regulile fiecărei categorii.">
        Turneul 2
      </PageTitle>
      <div className="space-y-2">
        {(categories ?? [])
          .filter((c) => RULES_T2[c.code])
          .map((c) => {
            const n = t2Groups(c.id);
            return (
              <Link key={c.id} href={`/admin/turnee/${c.code}`} className="block">
                <Card className="hover:border-orange-300">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{c.name}</span>
                    {n > 0 ? <Badge tone="green">{n} grupe create</Badge> : <Badge>de format</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{RULES_T2[c.code].note}</p>
                </Card>
              </Link>
            );
          })}
      </div>
    </>
  );
}
