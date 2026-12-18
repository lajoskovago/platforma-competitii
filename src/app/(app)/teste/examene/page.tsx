import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Empty, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { formatDateTime, isoToBucharest } from "@/lib/format";
import { AUDIENCE_LABEL, articleLabel, quizManagerOrganisers } from "@/lib/quiz";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createExam } from "../actions";

export const metadata = { title: "Examene de regulament" };

export default async function ExamsAdminPage() {
  const user = await requireUser();
  const organisers = quizManagerOrganisers(user);
  if (!organisers.length) redirect(APP_HOME);
  const supabase = await createSupabaseServer();
  const [{ data: exams }, { data: counts }] = await Promise.all([
    supabase
      .from("quiz_exams")
      .select("id, organiser, title, audience, question_count, duration_minutes, pass_percent, opens_at, closes_at, quiz_attempts(count)")
      .order("opens_at", { ascending: false }),
    supabase.rpc("quiz_article_counts"),
  ]);
  const now = new Date().getTime();
  const today = isoToBucharest(new Date().toISOString()).date;
  const inWeek = isoToBucharest(new Date(now + 7 * 86400_000).toISOString()).date;

  return (
    <>
      <PageTitle back="/teste" sub={`Examene pentru ${organisers.join(", ")}`}>
        Examene de regulament
      </PageTitle>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section>
          <SectionTitle>Examene</SectionTitle>
          {exams?.length ? (
            <div className="space-y-2">
              {exams.map((e) => {
                const started = (e.quiz_attempts as unknown as { count: number }[])[0]?.count ?? 0;
                const state =
                  now < Date.parse(e.opens_at) ? (
                    <Badge tone="blue">Programat</Badge>
                  ) : now < Date.parse(e.closes_at) ? (
                    <Badge tone="amber">Deschis</Badge>
                  ) : (
                    <Badge>Închis</Badge>
                  );
                return (
                  <Link key={e.id} href={`/teste/examene/${e.id}`} className="block">
                    <Card className="p-4 transition hover:border-court-orange">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="font-semibold text-navy">{e.title}</div>
                        {state}
                      </div>
                      <div className="mt-1 text-sm text-slate-500 tabular-nums">
                        {e.organiser} · {AUDIENCE_LABEL[e.audience]} · {e.question_count} întrebări · {e.duration_minutes} min ·{" "}
                        {e.pass_percent}%
                      </div>
                      <div className="mt-1 text-sm text-slate-500 tabular-nums">
                        {formatDateTime(e.opens_at)} – {formatDateTime(e.closes_at)} · {started} au început
                      </div>
                    </Card>
                  </Link>
                );
              })}
            </div>
          ) : (
            <Empty>Nu ați creat încă niciun examen.</Empty>
          )}
        </section>

        <section>
          <SectionTitle>Examen nou</SectionTitle>
          <Card className="p-4">
            <ActionForm action={createExam}>
              <Field label="Titlu">
                <input name="title" required placeholder="Examen regulament – ianuarie 2027" className={inputClass} />
              </Field>
              {organisers.length > 1 && (
                <Field label="Regiunea">
                  <select name="organiser" className={inputClass}>
                    {organisers.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label="Pentru">
                <select name="audience" defaultValue="referees" className={inputClass}>
                  {Object.entries(AUDIENCE_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Întrebări">
                  <input name="question_count" type="number" min={5} max={100} defaultValue={30} className={inputClass} />
                </Field>
                <Field label="Minute">
                  <input name="duration_minutes" type="number" min={5} max={240} defaultValue={30} className={inputClass} />
                </Field>
                <Field label="Promovare %">
                  <input name="pass_percent" type="number" min={1} max={100} defaultValue={80} className={inputClass} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Se deschide">
                  <input name="opens_date" type="date" required defaultValue={today} className={inputClass} />
                </Field>
                <Field label="Ora">
                  <input name="opens_time" type="time" defaultValue="08:00" className={inputClass} />
                </Field>
                <Field label="Se închide">
                  <input name="closes_date" type="date" required defaultValue={inWeek} className={inputClass} />
                </Field>
                <Field label="Ora">
                  <input name="closes_time" type="time" defaultValue="22:00" className={inputClass} />
                </Field>
              </div>
              <Field label="Articole" hint="Nimic bifat: întrebări din tot regulamentul.">
                <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-subtle p-2 text-sm">
                  {(counts ?? []).map((c) => (
                    <label key={c.article} className="flex items-center gap-2">
                      <input type="checkbox" name="articles" value={c.article} />
                      <span>
                        {articleLabel(c.article)} <span className="text-slate-400">({c.questions})</span>
                      </span>
                    </label>
                  ))}
                </div>
              </Field>
              <p className="text-xs text-slate-500">
                Fiecare persoană primește alte întrebări, la întâmplare. Are o singură încercare; vede scorul imediat, iar
                răspunsurile corecte după închiderea examenului.
              </p>
              <SubmitButton full>Creează examenul</SubmitButton>
            </ActionForm>
          </Card>
        </section>
      </div>
    </>
  );
}
