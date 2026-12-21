import { NextResponse, type NextRequest } from "next/server";
import { advanceIfDone, distribution, hashToken, leaderboard, loadSnapshot, publicQuestion, remainingMs } from "@/lib/arena";
import { createSupabaseAdmin } from "@/lib/supabase/server";

// the player id behind a token, remembered so 100 phones polling do not each cost a read
const who = new Map<string, string | null>();

async function playerFor(sessionId: string, token: string) {
  const key = `${sessionId}:${hashToken(token)}`;
  if (who.has(key)) return who.get(key)!;
  const { data } = await createSupabaseAdmin()
    .from("arena_players")
    .select("id")
    .eq("session_id", sessionId)
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (who.size > 20000) who.clear();
  who.set(key, data?.id ?? null);
  return data?.id ?? null;
}

/** What a fan's phone shows now. Polled every ~1.5 s. */
export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("s") ?? "";
  const token = req.nextUrl.searchParams.get("t") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(sessionId) || !token) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const loaded = await loadSnapshot(sessionId);
  if (!loaded) return NextResponse.json({ gone: true }, { status: 404 });
  const snap = await advanceIfDone(loaded);
  const playerId = await playerFor(sessionId, token);
  if (!playerId) return NextResponse.json({ error: "Nu sunteți înscris în acest joc." }, { status: 403 });
  const me = snap.players.find((p) => p.id === playerId);
  if (!me || me.kicked) return NextResponse.json({ kicked: true });

  const { status, current_index: index, version } = snap.session;
  const q = snap.questions[index];
  const reveal = status === "reveal" || status === "leaderboard";
  const mine = snap.current.find((a) => a.player_id === playerId);
  const board = leaderboard(snap, 10000);
  const rank = board.findIndex((r) => r.id === playerId) + 1;

  return NextResponse.json(
    {
      status,
      version,
      title: snap.quizTitle,
      club: snap.clubName,
      clubLogo: snap.clubLogo,
      index,
      total: snap.questions.length,
      question: q && status !== "lobby" && status !== "ended" ? publicQuestion(q, reveal) : null,
      remainingMs: remainingMs(snap),
      dist: reveal ? distribution(snap) : null,
      me: {
        nickname: me.nickname,
        points: snap.totals.get(playerId) ?? 0,
        rank,
        players: board.length,
        answered: !!mine,
        last: reveal && mine ? { correct: mine.correct, points: mine.points } : null,
        prizeCode: status === "ended" ? me.prize_code : null,
      },
      top: status === "leaderboard" || status === "ended" ? board.slice(0, 5).map(({ nickname, points }) => ({ nickname, points })) : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
