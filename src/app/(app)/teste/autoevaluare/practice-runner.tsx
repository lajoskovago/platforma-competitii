"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { articleLabel, percent } from "@/lib/quiz";
import { checkQuestion } from "../actions";

type Question = { code: string; text_ro: string; text_en: string | null; articles: number[] };
type Result = { given: boolean; answer: boolean; explanation: string | null };

export function PracticeRunner({ questions, again }: { questions: Question[]; again: string }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [showEn, setShowEn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const done = index >= questions.length;
  const correct = Object.values(results).filter((r) => r.given === r.answer).length;
  const answered = Object.keys(results).length;

  if (done) {
    const p = percent(correct, questions.length);
    const wrong = questions.filter((q) => results[q.code] && results[q.code].given !== results[q.code].answer);
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-subtle bg-surface p-6 text-center">
          <div className="text-sm font-semibold uppercase tracking-wide text-slate-500">Rezultat</div>
          <div className="mt-1 text-4xl font-extrabold text-navy tabular-nums">
            {correct} / {questions.length}
          </div>
          <div className={`mt-1 text-lg font-bold tabular-nums ${p >= 70 ? "text-emerald-700" : "text-court-orange"}`}>{p}%</div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button className={buttonClass("primary")} onClick={() => router.push(again + `&t=${Date.now()}`)}>
              Alt test
            </button>
            <Link href="/teste" className={buttonClass("secondary")}>
              Înapoi la teste
            </Link>
          </div>
        </div>
        {wrong.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Greșite ({wrong.length})</h2>
            {wrong.map((q) => (
              <div key={q.code} className="rounded-xl border border-subtle bg-surface p-4 text-sm">
                <p className="font-medium text-navy">{q.text_ro}</p>
                <p className="mt-2 text-slate-600">
                  Răspuns corect: <b>{results[q.code].answer ? "DA" : "NU"}</b>
                  {results[q.code].explanation && <> · {results[q.code].explanation}</>}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const q = questions[index];
  const r = results[q.code];

  const answer = (given: boolean) => {
    if (r || pending) return;
    setError(null);
    start(async () => {
      const res = await checkQuestion(q.code);
      if ("error" in res) setError(res.error);
      else setResults((prev) => ({ ...prev, [q.code]: { given, answer: res.answer, explanation: res.explanation } }));
    });
  };

  const choiceClass = (value: boolean) => {
    const base = "min-h-14 flex-1 rounded-xl border-2 text-lg font-extrabold transition disabled:cursor-default";
    if (!r) return `${base} border-navy bg-surface text-navy hover:bg-subtle-fill`;
    if (value === r.answer) return `${base} border-emerald-600 bg-emerald-600 text-white`;
    if (value === r.given) return `${base} border-red-600 bg-red-50 text-red-700`;
    return `${base} border-subtle bg-surface text-slate-400`;
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-sm text-slate-500 tabular-nums">
        <span>
          Întrebarea {index + 1} din {questions.length}
        </span>
        <span>
          Corecte: {correct} / {answered}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-subtle-fill">
        <div className="h-full bg-court-orange transition-all" style={{ width: `${(index / questions.length) * 100}%` }} />
      </div>

      <div className="rounded-2xl border border-subtle bg-surface p-5">
        <p className="text-lg font-semibold leading-snug text-navy">{q.text_ro}</p>
        {showEn && q.text_en && <p className="mt-3 border-t border-subtle pt-3 text-sm italic text-slate-600">{q.text_en}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>{q.articles.map(articleLabel).join(" · ")}</span>
          {q.text_en && (
            <button type="button" className="font-semibold text-navy underline" onClick={() => setShowEn((v) => !v)}>
              {showEn ? "Ascunde engleza" : "Vezi în engleză"}
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        <button className={choiceClass(true)} disabled={!!r || pending} onClick={() => answer(true)}>
          DA
        </button>
        <button className={choiceClass(false)} disabled={!!r || pending} onClick={() => answer(false)}>
          NU
        </button>
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      {r && (
        <div
          className={`rounded-xl border p-4 text-sm ${r.given === r.answer ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}
        >
          <div className="font-bold">{r.given === r.answer ? "Corect!" : `Greșit. Răspunsul corect: ${r.answer ? "DA" : "NU"}`}</div>
          {r.explanation && <p className="mt-1">{r.explanation}</p>}
        </div>
      )}

      {r && (
        <button className={buttonClass("primary", true)} onClick={() => setIndex((i) => i + 1)}>
          {index + 1 < questions.length ? "Următoarea întrebare" : "Vezi rezultatul"}
        </button>
      )}
    </div>
  );
}
