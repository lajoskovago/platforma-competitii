import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, Card, PageTitle, SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { formatDateTime } from "@/lib/format";
import { AUDIENCE_LABEL, articleLabel, percent, quizManagerOrganisers } from "@/lib/quiz";
import { createSupabaseServer } from "@/lib/supabase/server";
import { DeleteExamButton } from "./delete-exam-button";

export const metadata = { title: "Rezultate examen" };

export default async function ExamResultsPage({ params }: PageProps<"/teste/examene/[id]">) {
  const user = await requireUser();
  if (!quizManagerOrganisers(user).length) redirect(APP_HOME);
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const { data: exam } = await supabase.from("quiz_exams").select("*").eq("id", id).maybeSingle();
  if (!exam) notFound();
  const { data: rows } = await supabase.rpc("quiz_exam_results", { p_exam: id });
  const list = rows ?? [];
  const finished = list.filter((r) => r.finished);
  const passed = finished.filter((r) => percent(r.correct ?? 0, r.total) >= exam.pass_percent);
  const avg = finished.length
    ? Math.round(finished.reduce((s, r) => s + percent(r.correct ?? 0, r.total), 0) / finished.length)
    : null;

  return (
    <>
      <PageTitle
        back="/teste/examene"
        sub={`${exam.organiser} · ${AUDIENCE_LABEL[exam.audience]} · ${formatDateTime(exam.opens_at)} – ${formatDateTime(exam.closes_at)}`}
      >
        {exam.title}
      </PageTitle>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Invitați", list.length],
          ["Au terminat", finished.length],
          ["Promovați", passed.length],
          ["Media", avg === null ? "—" : `${avg}%`],
        ].map(([label, value]) => (
          <Card key={label} className="p-3 text-center">
            <div className="text-2xl font-extrabold text-navy tabular-nums">{value}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
          </Card>
        ))}
      </div>

      <p className="mb-4 text-sm text-slate-600">
        {exam.question_count} întrebări · {exam.duration_minutes} min · promovare {exam.pass_percent}%
        {exam.articles.length > 0 && <> · {exam.articles.map(articleLabel).join(", ")}</>}
      </p>

      <SectionTitle>Participanți</SectionTitle>
      <Card className="divide-y divide-subtle">
        {list.map((r) => {
          const p = percent(r.correct ?? 0, r.total);
          const status = r.finished ? (
            p >= exam.pass_percent ? (
              <Badge tone="green">
                {r.correct}/{r.total} · {p}%
              </Badge>
            ) : (
              <Badge tone="red">
                {r.correct}/{r.total} · {p}%
              </Badge>
            )
          ) : r.attempt_id ? (
            <Badge tone="amber">În desfășurare</Badge>
          ) : (
            <Badge>Nu a început</Badge>
          );
          const row = (
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="font-medium text-navy">{r.full_name}</div>
                <div className="text-xs text-slate-500">
                  {[r.city, r.started_at && `început ${formatDateTime(r.started_at)}`].filter(Boolean).join(" · ")}
                </div>
              </div>
              {status}
            </div>
          );
          return r.finished && r.attempt_id ? (
            <Link key={r.user_id} href={`/teste/rezultat/${r.attempt_id}`} className="block hover:bg-subtle-fill">
              {row}
            </Link>
          ) : (
            <div key={r.user_id}>{row}</div>
          );
        })}
        {!list.length && <p className="px-4 py-3 text-sm text-slate-500">Nu există arbitri sau oficiali în această regiune.</p>}
      </Card>

      <div className="mt-6">
        <DeleteExamButton examId={exam.id} />
      </div>
    </>
  );
}
