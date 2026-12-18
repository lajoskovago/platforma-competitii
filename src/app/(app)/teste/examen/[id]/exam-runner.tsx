"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { saveExamAnswer, startExam, submitExam } from "../../actions";

export function StartExamButton({ examId, minutes }: { examId: string; minutes: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        className={buttonClass("primary", true)}
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Începeți examenul? Aveți ${minutes} de minute, iar timpul nu se oprește.`)) return;
          start(async () => {
            const res = await startExam(examId);
            if (res?.error) setError(res.error);
          });
        }}
      >
        {pending ? "Se pregătește…" : "Începe examenul"}
      </button>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

type Item = { ord: number; text_ro: string; text_en: string | null; answer: boolean | null };

function useCountdown(deadline: string) {
  const [left, setLeft] = useState(() => Date.parse(deadline) - Date.now());
  useEffect(() => {
    const t = setInterval(() => setLeft(Date.parse(deadline) - Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline]);
  return Math.max(0, left);
}

export function ExamRunner({
  attemptId,
  examId,
  deadline,
  items,
}: {
  attemptId: string;
  examId: string;
  deadline: string;
  items: Item[];
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<number, boolean | null>>(() =>
    Object.fromEntries(items.map((i) => [i.ord, i.answer])),
  );
  const [saving, setSaving] = useState<Record<number, boolean>>({});
  const [failed, setFailed] = useState<Record<number, string>>({});
  const [showEn, setShowEn] = useState<Record<number, boolean>>({});
  const [submitting, startSubmit] = useTransition();
  const left = useCountdown(deadline);
  const expired = left <= 0;

  // time is up: the server has closed the attempt; show the result
  useEffect(() => {
    if (expired) router.refresh();
  }, [expired, router]);

  const answeredCount = Object.values(answers).filter((a) => a !== null).length;
  const mm = Math.floor(left / 60000);
  const ss = Math.floor((left % 60000) / 1000);

  const choose = async (ord: number, value: boolean) => {
    if (expired) return;
    const next = answers[ord] === value ? null : value;
    const before = answers[ord];
    setAnswers((a) => ({ ...a, [ord]: next }));
    setSaving((s) => ({ ...s, [ord]: true }));
    const res = await saveExamAnswer(attemptId, ord, next);
    setSaving((s) => ({ ...s, [ord]: false }));
    if (res.error) {
      setAnswers((a) => ({ ...a, [ord]: before }));
      setFailed((f) => ({ ...f, [ord]: res.error! }));
    } else {
      setFailed((f) => Object.fromEntries(Object.entries(f).filter(([k]) => Number(k) !== ord)));
    }
  };

  const submit = () => {
    const missing = items.length - answeredCount;
    const msg = missing
      ? `Mai aveți ${missing} întrebări fără răspuns (se punctează ca greșite). Predați examenul?`
      : "Predați examenul? După predare nu mai puteți schimba răspunsurile.";
    if (!window.confirm(msg)) return;
    startSubmit(async () => {
      await submitExam(attemptId, examId);
    });
  };

  const btn = (selected: boolean) =>
    `min-h-11 flex-1 rounded-lg border-2 text-base font-extrabold transition ${selected ? "border-navy bg-navy text-white" : "border-subtle bg-surface text-navy hover:border-navy"}`;

  return (
    <div className="mx-auto max-w-2xl space-y-3 pb-24">
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b border-subtle bg-surface/95 px-4 py-3 backdrop-blur lg:top-0">
        <div className="text-sm text-slate-600 tabular-nums">
          Răspunsuri: <b className="text-navy">{answeredCount}</b> / {items.length}
        </div>
        <div
          className={`rounded-lg px-3 py-1 text-lg font-extrabold tabular-nums ${left < 60_000 ? "bg-red-100 text-red-700" : left < 5 * 60_000 ? "bg-amber-100 text-amber-800" : "bg-subtle-fill text-navy"}`}
          aria-live="polite"
        >
          {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </div>
      </div>

      {items.map((it) => (
        <div key={it.ord} className="rounded-xl border border-subtle bg-surface p-4">
          <div className="flex gap-3">
            <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-subtle-fill text-xs font-bold text-navy tabular-nums">
              {it.ord}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium leading-snug text-navy">{it.text_ro}</p>
              {showEn[it.ord] && it.text_en && <p className="mt-2 text-sm italic text-slate-600">{it.text_en}</p>}
              {it.text_en && (
                <button
                  type="button"
                  className="mt-1 text-xs font-semibold text-slate-500 underline"
                  onClick={() => setShowEn((s) => ({ ...s, [it.ord]: !s[it.ord] }))}
                >
                  {showEn[it.ord] ? "Ascunde engleza" : "Vezi în engleză"}
                </button>
              )}
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button className={btn(answers[it.ord] === true)} disabled={expired} onClick={() => choose(it.ord, true)}>
              DA
            </button>
            <button className={btn(answers[it.ord] === false)} disabled={expired} onClick={() => choose(it.ord, false)}>
              NU
            </button>
          </div>
          {saving[it.ord] && <p className="mt-1 text-xs text-slate-400">Se salvează…</p>}
          {failed[it.ord] && <p className="mt-1 text-xs text-red-700">Nu s-a salvat: {failed[it.ord]}</p>}
        </div>
      ))}

      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-subtle bg-surface/95 p-3 backdrop-blur lg:bottom-0 lg:left-60">
        <div className="mx-auto max-w-2xl">
          <button className={buttonClass("primary", true)} disabled={submitting || expired} onClick={submit}>
            {submitting ? "Se predă…" : "Predă examenul"}
          </button>
        </div>
      </div>
    </div>
  );
}
