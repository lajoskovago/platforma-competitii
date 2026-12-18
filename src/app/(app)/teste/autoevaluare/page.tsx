import { redirect } from "next/navigation";
import { Empty, LinkButton, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { articleLabel, canUseQuiz, parseArticles } from "@/lib/quiz";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PracticeRunner } from "./practice-runner";

export const metadata = { title: "Autoevaluare" };

export default async function PracticePage({ searchParams }: PageProps<"/teste/autoevaluare">) {
  const user = await requireUser();
  if (!canUseQuiz(user)) redirect(APP_HOME);
  const sp = (await searchParams) as Record<string, string | undefined>;
  const n = Math.min(Math.max(parseInt(sp.n ?? "20", 10) || 20, 1), 50);
  const articles = parseArticles(sp.art);

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("quiz_practice", { p_count: n, p_articles: articles });

  return (
    <>
      <PageTitle back="/teste" sub={articles.length ? articles.map(articleLabel).join(", ") : "Toate articolele"}>
        Autoevaluare
      </PageTitle>
      {error ? (
        <Empty>{error.message}</Empty>
      ) : data?.length ? (
        // a new key per load, so "Alt test" starts fresh
        <PracticeRunner key={data.map((q) => q.code).join()} questions={data} again={`/teste/autoevaluare?n=${n}${articles.length ? `&art=${articles.join(",")}` : ""}`} />
      ) : (
        <Empty>
          Nu sunt întrebări pentru această alegere.{" "}
          <LinkButton href="/teste" variant="subtle">
            Înapoi
          </LinkButton>
        </Empty>
      )}
    </>
  );
}
