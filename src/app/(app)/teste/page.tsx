import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, Empty, Field, LinkButton, PageTitle, SectionTitle, buttonClass, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { formatDateTime } from "@/lib/format";
import { articleLabel, canUseQuiz, percent, quizManagerOrganisers } from "@/lib/quiz";
import { createSupabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Teste de regulament" };

export default async function QuizHomePage() {
  const user = await requireUser();
  if (!canUseQuiz(user)) redirect(APP_HOME);
  const supabase = await createSupabaseServer();
  const [{ data: exams }, { data: counts }] = await Promise.all([
    supabase.rpc("quiz_my_exams"),
    supabase.rpc("quiz_article_counts"),
  ]);
  const loaded = (counts ?? []).length > 0;
  const now = new Date().getTime();
  const managed = quizManagerOrganisers(user);

  const examState = (e: NonNullable<typeof exams>[number]) => {
    if (e.finished) {
      const p = percent(e.correct ?? 0, e.total);
      return p >= e.pass_percent ? (
        <Badge tone="green">Promovat · {e.correct}/{e.total} ({p}%)</Badge>
      ) : (
        <Badge tone="red">Nepromovat · {e.correct}/{e.total} ({p}%)</Badge>
      );
    }
    if (e.attempt_id) return <Badge tone="amber">În desfășurare</Badge>;
    if (now < Date.parse(e.opens_at)) return <Badge tone="blue">Se deschide {formatDateTime(e.opens_at)}</Badge>;
    if (now >= Date.parse(e.closes_at)) return <Badge>Închis, nesusținut</Badge>;
    return <Badge tone="amber">Deschis până {formatDateTime(e.closes_at)}</Badge>;
  };

  return (
    <>
      <PageTitle sub="Întrebări oficiale din Regulamentul Oficial al Jocului de Baschet">Teste de regulament</PageTitle>

      {managed.length > 0 && (
        <div className="mb-4">
          <LinkButton href="/teste/examene" variant="secondary">
            Administrare examene
          </LinkButton>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle>Autoevaluare</SectionTitle>
          <Card className="p-4">
            <p className="mb-4 text-sm text-slate-600">
              Întrebări la întâmplare, cu răspuns DA / NU. După fiecare răspuns vedeți dacă ați avut dreptate și explicația, cu
              articolul din regulament. Rezultatele nu se salvează.
            </p>
            <form action="/teste/autoevaluare" className="space-y-4">
              <Field label="Număr de întrebări">
                <select name="n" defaultValue="20" className={inputClass}>
                  {[10, 20, 30, 50].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Articol" hint="Doar întrebările care trimit la articolul ales.">
                <select name="art" defaultValue="" className={inputClass}>
                  <option value="">Toate articolele</option>
                  {(counts ?? []).map((c) => (
                    <option key={c.article} value={c.article}>
                      {articleLabel(c.article)} ({c.questions})
                    </option>
                  ))}
                </select>
              </Field>
              <button className={buttonClass("primary", true)}>Începe testul</button>
            </form>
            {!loaded && <p className="mt-3 text-sm text-amber-700">Întrebările nu au fost încă încărcate.</p>}
          </Card>
        </section>

        <section>
          <SectionTitle>Examenele mele</SectionTitle>
          {exams?.length ? (
            <div className="space-y-2">
              {exams.map((e) => (
                <Link key={e.id} href={`/teste/examen/${e.id}`} className="block">
                  <Card className="p-4 transition hover:border-court-orange">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="font-semibold text-navy">{e.title}</div>
                      {examState(e)}
                    </div>
                    <div className="mt-1 text-sm text-slate-500 tabular-nums">
                      {e.question_count} întrebări · {e.duration_minutes} min · promovare {e.pass_percent}%
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <Empty>Nu aveți examene programate. Le anunță responsabilul cu arbitrii din regiune.</Empty>
          )}
        </section>
      </div>
    </>
  );
}
