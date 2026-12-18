import { Badge, Card } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { articleLabel, percent, type Attempt } from "@/lib/quiz";

/** A finished attempt: the score and, once revealed, every question with the correct answer. */
export function AttemptReview({ attempt }: { attempt: Attempt }) {
  const correct = attempt.correct ?? 0;
  const p = percent(correct, attempt.total);
  const passed = p >= attempt.exam.pass_percent;
  const yn = (v: boolean | null) => (v === null ? "—" : v ? "DA" : "NU");

  return (
    <div className="space-y-4">
      <Card className="p-6 text-center">
        <div className="text-sm font-semibold uppercase tracking-wide text-slate-500">{attempt.person}</div>
        <div className="mt-1 text-4xl font-extrabold text-navy tabular-nums">
          {correct} / {attempt.total}
        </div>
        <div className="mt-2">
          {passed ? <Badge tone="green">Promovat · {p}%</Badge> : <Badge tone="red">Nepromovat · {p}%</Badge>}
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Prag de promovare {attempt.exam.pass_percent}% · predat {formatDateTime(attempt.submitted_at ?? attempt.deadline)}
        </p>
        {!attempt.revealed && (
          <p className="mt-3 text-sm text-slate-600">
            Răspunsurile corecte apar aici după ce examenul se închide ({formatDateTime(attempt.exam.closes_at)}).
          </p>
        )}
      </Card>

      {attempt.revealed && (
        <div className="space-y-2">
          {attempt.items.map((it) => {
            const ok = it.answer !== null && it.answer === it.correct;
            return (
              <div
                key={it.ord}
                className={`rounded-xl border bg-surface p-4 text-sm ${ok ? "border-subtle" : "border-red-200"}`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}
                  >
                    {it.ord}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-navy">{it.text_ro}</p>
                    <p className="mt-1 text-slate-600">
                      Răspuns dat: <b>{yn(it.answer)}</b> · corect: <b>{yn(it.correct)}</b>
                      <span className="text-slate-400"> · {it.code}</span>
                    </p>
                    {it.explanation && <p className="mt-1 text-slate-500">{it.explanation}</p>}
                    {it.articles.length > 0 && (
                      <p className="mt-1 text-xs text-slate-400">{it.articles.map(articleLabel).join(" · ")}</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
