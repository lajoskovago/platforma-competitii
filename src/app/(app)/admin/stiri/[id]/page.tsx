import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/ui";
import { requireNewsEditor } from "@/lib/auth";
import type { News } from "@/lib/public-site";
import { createSupabaseServer } from "@/lib/supabase/server";
import { NewsForm } from "../news-form";

export default async function EditNewsPage({ params }: PageProps<"/admin/stiri/[id]">) {
  const { id } = await params;
  await requireNewsEditor();
  const supabase = await createSupabaseServer();
  const { data } = await supabase.from("news").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const item = data as News;
  return (
    <>
      <PageTitle
        back="/admin/stiri"
        sub={
          <Link href={`/stiri/${item.slug}`} className="text-brand-700 underline">
            Vezi pe site
          </Link>
        }
      >
        Modifică știrea
      </PageTitle>
      <NewsForm item={item} />
    </>
  );
}
