"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import { authEmailError, dbError, str, type ActionState } from "@/lib/action-state";
import { newPin, type QuestionKind } from "@/lib/arena";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

const KINDS: QuestionKind[] = ["choice", "truefalse", "number", "order", "poll"];
const IMAGE_TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

async function canRun(clubId: string) {
  const user = await requireUser();
  return user.isAdmin || user.arenaClubIds.includes(clubId);
}

/** The quiz, if the user can edit it (RLS hides the others). */
async function quizFor(quizId: string) {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.from("arena_quizzes").select("id, club_id").eq("id", quizId).maybeSingle();
  return data ? { supabase, quiz: data } : null;
}

export async function createQuiz(_: ActionState, fd: FormData): Promise<ActionState> {
  const clubId = str(fd, "club_id");
  const title = str(fd, "title");
  if (!clubId || !(await canRun(clubId))) return { error: "Alegeți clubul." };
  if (title.length < 2) return { error: "Dați un titlu quizului." };
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from("arena_quizzes")
    .insert({ club_id: clubId, title, created_by: user.id })
    .select("id")
    .single();
  if (error) return dbError(error);
  redirect(`/quiz/${data.id}`);
}

export async function renameQuiz(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await quizFor(str(fd, "quiz_id"));
  const title = str(fd, "title");
  if (!ctx) return { error: "Quizul nu există." };
  if (title.length < 2) return { error: "Dați un titlu quizului." };
  const { error } = await ctx.supabase.from("arena_quizzes").update({ title, updated_at: new Date().toISOString() }).eq("id", ctx.quiz.id);
  if (error) return dbError(error);
  refresh();
  return { ok: "Titlul a fost salvat." };
}

export async function deleteQuiz(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await quizFor(str(fd, "quiz_id"));
  if (!ctx) return { error: "Quizul nu există." };
  const { error } = await ctx.supabase.from("arena_quizzes").delete().eq("id", ctx.quiz.id);
  if (error) return dbError(error);
  redirect("/quiz");
}

/** Read the question form: kind-specific options and right answers. */
function parseQuestion(fd: FormData) {
  const kind = str(fd, "kind") as QuestionKind;
  if (!KINDS.includes(kind)) return { error: "Alegeți tipul întrebării." } as const;
  const prompt = str(fd, "prompt");
  if (prompt.length < 2 || prompt.length > 300) return { error: "Scrieți întrebarea (maxim 300 de caractere)." } as const;
  const time_limit = Math.min(120, Math.max(5, Number(str(fd, "time_limit")) || 20));
  const points = Math.min(5000, Math.max(0, Number(str(fd, "points")) || 0));

  let options: string[] = [];
  let correct: number[] = [];
  let number_answer: number | null = null;
  let number_tolerance: number | null = null;

  if (kind === "truefalse") {
    options = ["Adevărat", "Fals"];
    correct = [str(fd, "tf") === "false" ? 1 : 0];
  } else if (kind === "number") {
    const a = Number(str(fd, "number_answer").replace(",", "."));
    if (str(fd, "number_answer") === "" || !Number.isFinite(a)) return { error: "Completați răspunsul corect (un număr)." } as const;
    number_answer = a;
    const t = Number(str(fd, "number_tolerance").replace(",", "."));
    number_tolerance = Number.isFinite(t) && t > 0 ? t : null;
  } else {
    // options keep their row: the 'correct' checkboxes refer to the row number
    const rows: { text: string; ok: boolean }[] = [];
    for (let i = 0; i < 6; i++) {
      const text = str(fd, `opt_${i}`);
      if (text) rows.push({ text: text.slice(0, 80), ok: fd.get(`ok_${i}`) === "on" });
    }
    if (rows.length < 2) return { error: "Completați cel puțin 2 variante." } as const;
    options = rows.map((r) => r.text);
    if (kind === "choice") {
      correct = rows.flatMap((r, i) => (r.ok ? [i] : []));
      if (correct.length === 0) return { error: "Bifați cel puțin un răspuns corect." } as const;
    }
  }
  return {
    row: { kind, prompt, options, correct, number_answer, number_tolerance, time_limit, points: kind === "poll" ? 0 : points },
  } as const;
}

async function uploadImage(quizId: string, file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) return { path: null };
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return { error: "Poza trebuie să fie JPG, PNG sau WebP." };
  if (file.size > 600_000) return { error: "Poza este prea mare (maxim 600 KB)." };
  const path = `${quizId}/${Date.now()}.${ext}`;
  const { error } = await createSupabaseAdmin()
    .storage.from("arena-images")
    .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  return error ? { error: "Poza nu a putut fi încărcată." } : { path };
}

export async function saveQuestion(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await quizFor(str(fd, "quiz_id"));
  if (!ctx) return { error: "Quizul nu există." };
  const parsed = parseQuestion(fd);
  if ("error" in parsed) return { error: parsed.error };
  const questionId = str(fd, "question_id");

  const img = await uploadImage(ctx.quiz.id, fd.get("image"));
  if ("error" in img) return { error: img.error };
  const admin = createSupabaseAdmin();
  let oldImage: string | null = null;
  if (questionId) {
    const { data: old } = await ctx.supabase.from("arena_questions").select("image_path").eq("id", questionId).eq("quiz_id", ctx.quiz.id).maybeSingle();
    if (!old) return { error: "Întrebarea nu există." };
    oldImage = old.image_path;
  }
  const image_path = img.path ?? (fd.get("remove_image") === "on" ? null : oldImage);

  if (questionId) {
    const { error } = await ctx.supabase.from("arena_questions").update({ ...parsed.row, image_path }).eq("id", questionId);
    if (error) return dbError(error);
  } else {
    const { count } = await ctx.supabase.from("arena_questions").select("id", { count: "exact", head: true }).eq("quiz_id", ctx.quiz.id);
    if ((count ?? 0) >= 50) return { error: "Un quiz are cel mult 50 de întrebări." };
    const { error } = await ctx.supabase.from("arena_questions").insert({ ...parsed.row, image_path, quiz_id: ctx.quiz.id, position: count ?? 0 });
    if (error) return dbError(error);
  }
  if (oldImage && oldImage !== image_path) await admin.storage.from("arena-images").remove([oldImage]);
  await ctx.supabase.from("arena_quizzes").update({ updated_at: new Date().toISOString() }).eq("id", ctx.quiz.id);
  refresh();
  return { ok: questionId ? "Întrebarea a fost salvată." : "Întrebarea a fost adăugată." };
}

export async function deleteQuestion(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await quizFor(str(fd, "quiz_id"));
  if (!ctx) return { error: "Quizul nu există." };
  const { data: q } = await ctx.supabase.from("arena_questions").select("image_path").eq("id", str(fd, "question_id")).eq("quiz_id", ctx.quiz.id).maybeSingle();
  const { error } = await ctx.supabase.from("arena_questions").delete().eq("id", str(fd, "question_id")).eq("quiz_id", ctx.quiz.id);
  if (error) return dbError(error);
  if (q?.image_path) await createSupabaseAdmin().storage.from("arena-images").remove([q.image_path]);
  refresh();
  return { ok: "Întrebarea a fost ștearsă." };
}

/** Move a question one place up or down. */
export async function moveQuestion(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await quizFor(str(fd, "quiz_id"));
  if (!ctx) return { error: "Quizul nu există." };
  const { data: list } = await ctx.supabase.from("arena_questions").select("id").eq("quiz_id", ctx.quiz.id).order("position").order("created_at");
  const ids = (list ?? []).map((q) => q.id);
  const i = ids.indexOf(str(fd, "question_id"));
  const j = i + (str(fd, "dir") === "up" ? -1 : 1);
  if (i < 0 || j < 0 || j >= ids.length) return {};
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(ids.map((id, position) => ctx.supabase.from("arena_questions").update({ position }).eq("id", id)));
  refresh();
  return {};
}

/** Open a live session for the quiz and go to the phone remote. */
export async function startSession(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await quizFor(str(fd, "quiz_id"));
  if (!ctx) return { error: "Quizul nu există." };
  const { count } = await ctx.supabase.from("arena_questions").select("id", { count: "exact", head: true }).eq("quiz_id", ctx.quiz.id);
  if (!count) return { error: "Adăugați cel puțin o întrebare." };
  const user = await requireUser();
  const admin = createSupabaseAdmin();
  // one open session per quiz: close the previous one
  await admin.from("arena_sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("quiz_id", ctx.quiz.id).neq("status", "ended");
  const { data, error } = await admin
    .from("arena_sessions")
    .insert({ quiz_id: ctx.quiz.id, club_id: ctx.quiz.club_id, pin: await newPin(), host_id: user.id })
    .select("id")
    .single();
  if (error) return dbError(error);
  redirect(`/arena/telecomanda/${data.id}`);
}

// ---------------------------------------------------------------------------- marketing role

/** Club managers (or admins) give someone the club's marketing role: quizzes and the arena. */
export async function addMarketer(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const clubId = str(fd, "club_id");
  if (!user.isAdmin && !user.managedClubIds.includes(clubId)) return { error: "Doar administratorii clubului pot adăuga persoane." };
  const email = str(fd, "email").toLowerCase();
  const fullName = str(fd, "full_name");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Completați un email valid." };
  const admin = createSupabaseAdmin();
  const { data: existing } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
  let userId = existing?.id;
  if (!userId) {
    if (!fullName) return { error: "Completați numele persoanei (nu are încă un cont)." };
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName } });
    if (error) return { error: authEmailError(error) };
    userId = data.user.id;
    await admin.from("profiles").update({ full_name: fullName }).eq("id", userId);
  }
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("club_marketers").insert({ club_id: clubId, user_id: userId, added_by: user.id });
  if (error) return error.code === "23505" ? { error: "Persoana are deja acest rol." } : dbError(error);
  refresh();
  return { ok: existing ? "Rolul de marketing a fost adăugat." : "Invitația a fost trimisă și rolul a fost adăugat." };
}

export async function removeMarketer(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("club_marketers").delete().eq("club_id", str(fd, "club_id")).eq("user_id", str(fd, "user_id"));
  if (error) return dbError(error);
  refresh();
  return { ok: "Rolul a fost scos." };
}
