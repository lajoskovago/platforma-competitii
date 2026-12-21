import { NextResponse, type NextRequest } from "next/server";
import {
  advanceIfDone,
  distribution,
  forgetSnapshot,
  leaderboard,
  loadSnapshot,
  newPrizeCode,
  publicQuestion,
  remainingMs,
} from "@/lib/arena";
import { siteOrigin } from "@/lib/site-url";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

/** The host (club manager / marketing / admin) of this session's club, or null. */
async function hostOf(sessionId: string) {
  if (!/^[0-9a-f-]{36}$/.test(sessionId)) return null;
  const supabase = await createSupabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  // RLS: only people who can run the club's arena can read the session
  const { data: s } = await supabase.from("arena_sessions").select("id, club_id").eq("id", sessionId).maybeSingle();
  return s ? { userId: auth.user.id, session: s } : null;
}

/** Full state for the arena screen and the host's phone remote. */
export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("s") ?? "";
  if (!(await hostOf(sessionId))) return NextResponse.json({ error: "Fără acces." }, { status: 403 });
  const loaded = await loadSnapshot(sessionId);
  if (!loaded) return NextResponse.json({ error: "Sesiunea nu există." }, { status: 404 });
  const snap = await advanceIfDone(loaded);
  const { status, current_index: index } = snap.session;
  const q = snap.questions[index];
  const active = snap.players.filter((p) => !p.kicked);
  return NextResponse.json(
    {
      status,
      version: snap.session.version,
      pin: snap.session.pin,
      joinUrl: `${await siteOrigin()}/arena/${snap.session.pin}`,
      title: snap.quizTitle,
      club: snap.clubName,
      clubLogo: snap.clubLogo,
      index,
      total: snap.questions.length,
      question: q && status !== "lobby" ? publicQuestion(q, true) : null,
      remainingMs: remainingMs(snap),
      answered: snap.current.length,
      players: active.map((p) => ({ id: p.id, nickname: p.nickname })),
      dist: q ? distribution(snap) : null,
      top: leaderboard(snap, 10),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

type Action = "start" | "reveal" | "leaderboard" | "next" | "end" | "kick";

/** Move the session on (start, show the answer, leaderboard, next question, end) or remove a player. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { s?: string; action?: Action; player?: string; v?: number } | null;
  const sessionId = String(body?.s ?? "");
  if (!(await hostOf(sessionId))) return NextResponse.json({ error: "Fără acces." }, { status: 403 });
  forgetSnapshot(sessionId);
  const snap = await loadSnapshot(sessionId);
  if (!snap) return NextResponse.json({ error: "Sesiunea nu există." }, { status: 404 });
  const admin = createSupabaseAdmin();
  const { status, current_index: index, version } = snap.session;
  // the screen and the remote may both send the same step: only the first one counts
  if (typeof body?.v === "number" && body.v !== version) return NextResponse.json({ ok: true, stale: true });

  const move = async (patch: { status: string; current_index?: number; question_started_at?: string | null; ended_at?: string }) => {
    const { data } = await admin
      .from("arena_sessions")
      .update({ ...patch, version: version + 1 })
      .eq("id", sessionId)
      .eq("version", version)
      .select("id");
    forgetSnapshot(sessionId);
    return NextResponse.json({ ok: true, moved: !!data?.length });
  };

  const finish = async () => {
    const top = leaderboard(snap, 3).filter((r) => r.points > 0);
    for (const r of top) if (!r.prize_code) await admin.from("arena_players").update({ prize_code: newPrizeCode() }).eq("id", r.id);
    return move({ status: "ended", question_started_at: null, ended_at: new Date().toISOString() });
  };

  switch (body?.action) {
    case "start":
      if (status !== "lobby" || snap.questions.length === 0) break;
      return move({ status: "question", current_index: 0, question_started_at: new Date().toISOString() });
    case "reveal":
      if (status !== "question") break;
      return move({ status: "reveal" });
    case "leaderboard":
      if (status !== "reveal") break;
      return move({ status: "leaderboard" });
    case "next":
      if (status !== "reveal" && status !== "leaderboard") break;
      if (index + 1 >= snap.questions.length) return finish();
      return move({ status: "question", current_index: index + 1, question_started_at: new Date().toISOString() });
    case "end":
      if (status === "ended") break;
      return finish();
    case "kick": {
      if (!body.player) break;
      await admin.from("arena_players").update({ kicked: true }).eq("id", body.player).eq("session_id", sessionId);
      await admin.from("arena_sessions").update({ version: version + 1 }).eq("id", sessionId);
      forgetSnapshot(sessionId);
      return NextResponse.json({ ok: true });
    }
  }
  return NextResponse.json({ ok: true, moved: false });
}
