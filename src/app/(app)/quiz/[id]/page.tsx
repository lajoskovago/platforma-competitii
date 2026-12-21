import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Empty, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { arenaImageUrl, type QuestionKind } from "@/lib/arena";
import { createSupabaseServer } from "@/lib/supabase/server";
import { deleteQuestion, deleteQuiz, moveQuestion, renameQuiz, startSession } from "../actions";
import { QuestionForm } from "../question-form";

const KIND: Record<QuestionKind, string> = {
  choice: "Alegere",
  truefalse: "Adevărat / Fals",
  number: "Număr",
  order: "Ordine",
  poll: "Sondaj",
};

export default async function QuizEditPage({ params }: PageProps<"/quiz/[id]">) {
  await requireUser();
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const [{ data: quiz }, { data: questions }] = await Promise.all([
    supabase.from("arena_quizzes").select("id, title, club:clubs(name)").eq("id", id).maybeSingle(),
    supabase.from("arena_questions").select("*").eq("quiz_id", id).order("position").order("created_at"),
  ]);
  if (!quiz) notFound();
  const list = questions ?? [];
  const seconds = list.reduce((s, q) => s + q.time_limit + 8, 0);

  return (
    <>
      <PageTitle back="/quiz" sub={`${quiz.club?.name ?? ""} · ${list.length} întrebări · cca ${Math.max(1, Math.round(seconds / 60))} min`}>
        {quiz.title}
      </PageTitle>

      <Card className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1 text-sm text-slate-600">
          Gata? Porniți jocul de pe telefonul celui care citește întrebările: el primește telecomanda și trimite linkul ecranului celui cu laptopul din sală (ecranul nu cere cont și nu are butoane). Fanii intră scanând codul QR de pe ecran.
        </div>
        <ActionForm action={startSession} className="">
          <input type="hidden" name="quiz_id" value={quiz.id} />
          <SubmitButton full={false} disabled={list.length === 0}>
            ▶ Pornește în arenă
          </SubmitButton>
        </ActionForm>
      </Card>

      <SectionTitle>Întrebări</SectionTitle>
      {list.length === 0 ? (
        <Empty>Nicio întrebare încă. Adăugați prima mai jos.</Empty>
      ) : (
        <ol className="mb-6 space-y-3">
          {list.map((q, i) => (
            <li key={q.id}>
              <Card>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 w-6 shrink-0 text-right font-extrabold text-slate-400 tabular-nums">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy">{q.prompt}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-slate-500">
                      <Badge>{KIND[q.kind as QuestionKind]}</Badge>
                      <span>{q.time_limit}s</span>
                      {q.kind !== "poll" && <span>· {q.points} p</span>}
                      {q.kind === "number" && (
                        <span>
                          · răspuns {String(q.number_answer)}
                          {q.number_tolerance ? ` (±${q.number_tolerance})` : ""}
                        </span>
                      )}
                      {(q.kind === "choice" || q.kind === "truefalse") && <span>· corect: {q.correct.map((c) => q.options[c]).join(", ")}</span>}
                      {q.image_path && <span>· 🖼️ poză</span>}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {(["up", "down"] as const).map((dir) => (
                      <ActionForm key={dir} action={moveQuestion} className="">
                        <input type="hidden" name="quiz_id" value={quiz.id} />
                        <input type="hidden" name="question_id" value={q.id} />
                        <input type="hidden" name="dir" value={dir} />
                        <button
                          disabled={dir === "up" ? i === 0 : i === list.length - 1}
                          aria-label={dir === "up" ? "Mută mai sus" : "Mută mai jos"}
                          className="h-9 w-9 rounded-lg bg-slate-100 font-bold disabled:opacity-30"
                        >
                          {dir === "up" ? "↑" : "↓"}
                        </button>
                      </ActionForm>
                    ))}
                  </div>
                </div>
                <details className="mt-3 border-t border-slate-100 pt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-navy">Editează</summary>
                  <div className="mt-3">
                    <QuestionForm
                      quizId={quiz.id}
                      q={{
                        id: q.id,
                        kind: q.kind as QuestionKind,
                        prompt: q.prompt,
                        options: q.options,
                        correct: q.correct,
                        number_answer: q.number_answer == null ? null : Number(q.number_answer),
                        number_tolerance: q.number_tolerance == null ? null : Number(q.number_tolerance),
                        time_limit: q.time_limit,
                        points: q.points,
                        image: arenaImageUrl(q.image_path),
                      }}
                    />
                    <ActionForm action={deleteQuestion} className="mt-3" confirm="Ștergeți întrebarea?">
                      <input type="hidden" name="quiz_id" value={quiz.id} />
                      <input type="hidden" name="question_id" value={q.id} />
                      <button className="text-sm font-semibold text-red-700 hover:underline">Șterge întrebarea</button>
                    </ActionForm>
                  </div>
                </details>
              </Card>
            </li>
          ))}
        </ol>
      )}

      <SectionTitle>Întrebare nouă</SectionTitle>
      <Card className="mb-8">
        <QuestionForm quizId={quiz.id} />
      </Card>

      <SectionTitle>Setări</SectionTitle>
      <Card className="space-y-4">
        <ActionForm action={renameQuiz} className="flex gap-2">
          <input type="hidden" name="quiz_id" value={quiz.id} />
          <input name="title" defaultValue={quiz.title} required maxLength={120} className={inputClass} aria-label="Titlu" />
          <SubmitButton full={false} variant="secondary">
            Redenumește
          </SubmitButton>
        </ActionForm>
        <ActionForm action={deleteQuiz} confirm="Ștergeți quizul cu toate întrebările și rezultatele lui?" className="">
          <input type="hidden" name="quiz_id" value={quiz.id} />
          <button className="text-sm font-semibold text-red-700 hover:underline">Șterge quizul</button>
        </ActionForm>
      </Card>
    </>
  );
}
