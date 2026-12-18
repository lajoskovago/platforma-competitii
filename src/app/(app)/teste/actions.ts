"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { bucharestToISO } from "@/lib/format";
import { parseArticles, quizManagerOrganisers } from "@/lib/quiz";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Self-test: the answer and explanation of one question. */
export async function checkQuestion(code: string): Promise<{ answer: boolean; explanation: string | null } | { error: string }> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("quiz_check", { p_code: code });
  if (error) return { error: error.message };
  const row = data?.[0];
  return row ? { answer: row.answer, explanation: row.explanation } : { error: "Întrebarea nu mai există." };
}

export async function startExam(examId: string): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("quiz_start", { p_exam: examId });
  if (error) return dbError(error);
  redirect(`/teste/examen/${examId}`);
}

export async function saveExamAnswer(attemptId: string, ord: number, answer: boolean | null): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  // the database function takes null to clear an answer
  const { error } = await supabase.rpc("quiz_answer", {
    p_attempt: attemptId,
    p_ord: ord,
    p_answer: answer as boolean,
  });
  return error ? dbError(error) : { ok: "saved" };
}

export async function submitExam(attemptId: string, examId: string): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("quiz_submit", { p_attempt: attemptId });
  if (error) return dbError(error);
  redirect(`/teste/examen/${examId}`);
}

export async function createExam(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const organisers = quizManagerOrganisers(user);
  const organiser = str(fd, "organiser") || organisers[0];
  if (!organiser || !organisers.includes(organiser)) return { error: "Nu puteți crea examene pentru această regiune." };

  const title = str(fd, "title");
  if (title.length < 3) return { error: "Scrieți titlul examenului." };
  const audience = str(fd, "audience");
  if (!["referees", "table", "both"].includes(audience)) return { error: "Alegeți cui se adresează." };
  const count = parseInt(str(fd, "question_count"), 10);
  const minutes = parseInt(str(fd, "duration_minutes"), 10);
  const pass = parseInt(str(fd, "pass_percent"), 10);
  if (!(count >= 5 && count <= 100)) return { error: "Numărul de întrebări: între 5 și 100." };
  if (!(minutes >= 5 && minutes <= 240)) return { error: "Durata: între 5 și 240 de minute." };
  if (!(pass >= 1 && pass <= 100)) return { error: "Pragul de promovare: între 1 și 100%." };
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME = /^\d{2}:\d{2}$/;
  const [od, ot, cd, ct] = [str(fd, "opens_date"), str(fd, "opens_time") || "00:00", str(fd, "closes_date"), str(fd, "closes_time") || "23:59"];
  if (!DATE.test(od) || !DATE.test(cd) || !TIME.test(ot) || !TIME.test(ct)) {
    return { error: "Alegeți când se deschide și când se închide examenul." };
  }
  const opensAt = bucharestToISO(od, ot);
  const closesAt = bucharestToISO(cd, ct);
  if (closesAt <= opensAt) return { error: "Examenul trebuie să se închidă după ce se deschide." };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from("quiz_exams")
    .insert({
      organiser,
      title,
      audience,
      question_count: count,
      duration_minutes: minutes,
      pass_percent: pass,
      articles: parseArticles(fd.getAll("articles").map(String).join(",")),
      opens_at: opensAt,
      closes_at: closesAt,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error) return dbError(error);
  redirect(`/teste/examene/${data.id}`);
}

export async function deleteExam(examId: string): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { error, count } = await supabase.from("quiz_exams").delete({ count: "exact" }).eq("id", examId);
  if (error) return dbError(error);
  if (!count) return { error: "Nu aveți drepturi pentru acest examen." };
  redirect("/teste/examene");
}
