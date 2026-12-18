import { notFound, redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { formatDateTime } from "@/lib/format";
import { articleLabel, canUseQuiz, type Attempt } from "@/lib/quiz";
import { createSupabaseServer } from "@/lib/supabase/server";
import { AttemptReview } from "../../attempt-review";
import { ExamRunner, StartExamButton } from "./exam-runner";

export const metadata = { title: "Examen de regulament" };

export default async function ExamPage({ params }: PageProps<"/teste/examen/[id]">) {
  const user = await requireUser();
  if (!canUseQuiz(user)) redirect(APP_HOME);
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const { data: exams } = await supabase.rpc("quiz_my_exams");
  const exam = exams?.find((e) => e.id === id);
  if (!exam) notFound();

  if (exam.attempt_id) {
    const { data } = await supabase.rpc("quiz_attempt", { p_attempt: exam.attempt_id });
    const attempt = data as unknown as Attempt | null;
    if (!attempt) notFound();
    return (
      <>
        <PageTitle back="/teste">{exam.title}</PageTitle>
        {attempt.finished ? (
          <AttemptReview attempt={attempt} />
        ) : (
          <ExamRunner
            attemptId={attempt.id}
            examId={exam.id}
            deadline={attempt.deadline}
            items={attempt.items.map(({ ord, text_ro, text_en, answer }) => ({ ord, text_ro, text_en, answer }))}
          />
        )}
      </>
    );
  }

  const now = new Date().getTime();
  const open = now >= Date.parse(exam.opens_at) && now < Date.parse(exam.closes_at);

  return (
    <>
      <PageTitle back="/teste">{exam.title}</PageTitle>
      <Card className="mx-auto max-w-xl space-y-4 p-6">
        <dl className="grid grid-cols-2 gap-3 text-sm tabular-nums">
          <div>
            <dt className="text-slate-500">Întrebări</dt>
            <dd className="font-semibold text-navy">{exam.question_count}, cu răspuns DA / NU</dd>
          </div>
          <div>
            <dt className="text-slate-500">Timp</dt>
            <dd className="font-semibold text-navy">{exam.duration_minutes} minute</dd>
          </div>
          <div>
            <dt className="text-slate-500">Promovare</dt>
            <dd className="font-semibold text-navy">minimum {exam.pass_percent}%</dd>
          </div>
          <div>
            <dt className="text-slate-500">Deschis</dt>
            <dd className="font-semibold text-navy">
              {formatDateTime(exam.opens_at)} – {formatDateTime(exam.closes_at)}
            </dd>
          </div>
        </dl>
        {exam.articles.length > 0 && (
          <p className="text-sm text-slate-600">Articole: {exam.articles.map(articleLabel).join(", ")}</p>
        )}
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>Aveți o singură încercare. Fiecare primește alte întrebări, alese la întâmplare.</li>
          <li>Timpul pornește când apăsați „Începe examenul” și nu se oprește dacă închideți pagina.</li>
          <li>Răspunsurile se salvează imediat; puteți reveni la ele până predați sau până expiră timpul.</li>
          <li>Autoevaluarea este închisă cât timp examenul este în desfășurare.</li>
        </ul>
        {open ? (
          <StartExamButton examId={exam.id} minutes={exam.duration_minutes} />
        ) : (
          <p className="rounded-lg bg-subtle-fill p-3 text-center text-sm font-semibold text-navy">
            {now < Date.parse(exam.opens_at) ? `Examenul se deschide ${formatDateTime(exam.opens_at)}.` : "Examenul s-a închis."}
          </p>
        )}
      </Card>
    </>
  );
}
