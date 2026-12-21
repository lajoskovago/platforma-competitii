import { NextResponse, type NextRequest } from "next/server";
import { acceptsAnswers, cleanAnswer, hashToken, loadSnapshot, scoreAnswer } from "@/lib/arena";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/** A fan answers the current question. One answer per question; scored on the server with the server's clock. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { s?: string; t?: string; q?: string; a?: unknown } | null;
  const sessionId = String(body?.s ?? "");
  const token = String(body?.t ?? "");
  if (!/^[0-9a-f-]{36}$/.test(sessionId) || !token) return NextResponse.json({ error: "bad request" }, { status: 400 });

  const now = Date.now();
  const snap = await loadSnapshot(sessionId);
  if (!snap) return NextResponse.json({ error: "Jocul s-a încheiat." }, { status: 404 });
  const q = snap.questions[snap.session.current_index];
  if (!q || q.id !== body?.q || !acceptsAnswers(snap, now)) {
    return NextResponse.json({ error: "Timpul pentru această întrebare a expirat." }, { status: 409 });
  }
  const answer = cleanAnswer(q, body?.a);
  if (!answer) return NextResponse.json({ error: "Răspuns invalid." }, { status: 400 });

  const admin = createSupabaseAdmin();
  const { data: player } = await admin
    .from("arena_players")
    .select("id, kicked")
    .eq("session_id", sessionId)
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (!player || player.kicked) return NextResponse.json({ error: "Nu sunteți înscris în acest joc." }, { status: 403 });

  const ms = Math.max(0, now - new Date(snap.session.question_started_at!).getTime());
  const { correct, points } = scoreAnswer(q, answer, ms);
  const { error } = await admin
    .from("arena_answers")
    .insert({ session_id: sessionId, question_id: q.id, player_id: player.id, answer, ms, correct, points });
  if (error) {
    if (error.code === "23505") return NextResponse.json({ ok: true, already: true });
    return NextResponse.json({ error: "Răspunsul nu a putut fi trimis. Încercați din nou." }, { status: 500 });
  }
  // the shared state refreshes by itself within 0.7 s; not clearing it keeps a burst of answers cheap
  return NextResponse.json({ ok: true });
}
