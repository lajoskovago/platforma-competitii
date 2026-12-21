"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, inputClass } from "@/components/ui";
import { PhotoFileInput } from "@/components/photo-file-input";
import { saveQuestion } from "./actions";

type Kind = "choice" | "truefalse" | "number" | "order" | "poll";

const KINDS: { value: Kind; label: string; hint: string }[] = [
  { value: "choice", label: "Alegere", hint: "2–6 variante; bifați răspunsul corect (sau mai multe)." },
  { value: "truefalse", label: "Adevărat / Fals", hint: "O afirmație: e adevărată sau falsă?" },
  { value: "number", label: "Ghicește numărul", hint: "Fanii scriu un număr; cel mai aproape ia cele mai multe puncte." },
  { value: "order", label: "Pune în ordine", hint: "Scrieți variantele în ordinea CORECTĂ; pe telefon apar amestecate." },
  { value: "poll", label: "Sondaj", hint: "Fără răspuns corect și fără puncte (ex. jucătorul meciului)." },
];

export type EditableQuestion = {
  id: string;
  kind: Kind;
  prompt: string;
  options: string[];
  correct: number[];
  number_answer: number | null;
  number_tolerance: number | null;
  time_limit: number;
  points: number;
  image: string | null;
};

/** Add or edit one question; the fields change with the question type. */
export function QuestionForm({ quizId, q }: { quizId: string; q?: EditableQuestion }) {
  const [kind, setKind] = useState<Kind>(q?.kind ?? "choice");
  const info = KINDS.find((k) => k.value === kind)!;
  const rows = Array.from({ length: 6 }, (_, i) => i);

  return (
    <ActionForm action={saveQuestion} resetOnSuccess={!q} className="space-y-4">
      <input type="hidden" name="quiz_id" value={quizId} />
      {q && <input type="hidden" name="question_id" value={q.id} />}

      <Field label="Tip">
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <label key={k.value} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-semibold ${kind === k.value ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-navy"}`}>
              <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
              {k.label}
            </label>
          ))}
        </div>
      </Field>
      <p className="-mt-2 text-xs text-slate-500">{info.hint}</p>

      <Field label="Întrebarea">
        <textarea name="prompt" required maxLength={300} rows={2} defaultValue={q?.prompt} className={inputClass} placeholder="ex. În ce an a câștigat CSM Oradea primul titlu?" />
      </Field>

      {(kind === "choice" || kind === "order" || kind === "poll") && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-slate-700">{kind === "order" ? "Variantele, în ordinea corectă" : "Variantele"}</legend>
          {rows.map((i) => (
            <div key={`${kind}-${i}`} className="flex items-center gap-2">
              <span className="w-5 text-right text-sm font-bold text-slate-400 tabular-nums">{i + 1}</span>
              <input name={`opt_${i}`} maxLength={80} defaultValue={q?.kind === kind ? q.options[i] : ""} placeholder={i < 2 ? "obligatoriu" : "opțional"} className={inputClass} />
              {kind === "choice" && (
                <label className="flex shrink-0 items-center gap-1 text-sm text-slate-700">
                  <input type="checkbox" name={`ok_${i}`} defaultChecked={q?.kind === "choice" && q.correct.includes(i)} className="h-5 w-5" />
                  corect
                </label>
              )}
            </div>
          ))}
        </fieldset>
      )}

      {kind === "truefalse" && (
        <Field label="Afirmația este">
          <div className="flex gap-3">
            {[
              ["true", "Adevărată"],
              ["false", "Falsă"],
            ].map(([v, l]) => (
              <label key={v} className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2">
                <input type="radio" name="tf" value={v} defaultChecked={q?.kind === "truefalse" ? (q.correct[0] === 1 ? v === "false" : v === "true") : v === "true"} />
                {l}
              </label>
            ))}
          </div>
        </Field>
      )}

      {kind === "number" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Răspunsul corect">
            <input name="number_answer" inputMode="decimal" required defaultValue={q?.number_answer ?? ""} className={inputClass} placeholder="ex. 1998" />
          </Field>
          <Field label="Puncte și pentru cine e aproape (±)" hint="ex. 5: răspunsurile între 1993 și 2003 primesc puncte, cu atât mai multe cu cât sunt mai aproape">
            <input name="number_tolerance" inputMode="decimal" defaultValue={q?.number_tolerance ?? ""} className={inputClass} placeholder="opțional" />
          </Field>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Timp de răspuns">
          <select name="time_limit" defaultValue={String(q?.time_limit ?? 20)} className={inputClass}>
            {[10, 15, 20, 30, 45, 60, 90].map((s) => (
              <option key={s} value={s}>
                {s} secunde
              </option>
            ))}
          </select>
        </Field>
        {kind !== "poll" && (
          <Field label="Puncte">
            <select name="points" defaultValue={String(q?.points || 1000)} className={inputClass}>
              <option value="500">Jumătate (500)</option>
              <option value="1000">Normal (1000)</option>
              <option value="2000">Dublu (2000)</option>
            </select>
          </Field>
        )}
      </div>

      <Field label="Poză (opțional)" hint="Apare pe ecranul din sală și pe telefoane.">
        <PhotoFileInput name="image" accept="image/jpeg,image/png,image/webp" maxSide={1280} quality={0.8} />
      </Field>
      {q?.image && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={q.image} alt="" className="h-12 w-16 rounded-lg object-cover" />
          <input type="checkbox" name="remove_image" /> scoate poza
        </label>
      )}

      <SubmitButton>{q ? "Salvează întrebarea" : "Adaugă întrebarea"}</SubmitButton>
    </ActionForm>
  );
}
