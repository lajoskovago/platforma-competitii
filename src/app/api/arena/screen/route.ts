import { NextResponse, type NextRequest } from "next/server";
import { advanceIfDone, distribution, leaderboard, loadSnapshot, publicQuestion, remainingMs } from "@/lib/arena";

/**
 * What the big screen in the gym shows. Public (the laptop needs no account): it carries only what the
 * whole room sees anyway, never the right answer before the reveal and never the prize codes.
 */
export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("s") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(sessionId)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const loaded = await loadSnapshot(sessionId);
  if (!loaded) return NextResponse.json({ gone: true }, { status: 404 });
  const snap = await advanceIfDone(loaded);

  const { status, current_index: index, version } = snap.session;
  const q = snap.questions[index];
  const reveal = status === "reveal" || status === "leaderboard";
  const active = snap.players.filter((p) => !p.kicked);
  return NextResponse.json(
    {
      status,
      version,
      title: snap.quizTitle,
      club: snap.clubName,
      clubLogo: snap.clubLogo,
      clubColor: snap.clubColor,
      clubAccent: snap.clubAccent,
      clubSport: snap.clubSport,
      index,
      total: snap.questions.length,
      question: q && status !== "lobby" && status !== "ended" ? publicQuestion(q, reveal) : null,
      remainingMs: remainingMs(snap),
      answered: snap.current.length,
      playerCount: active.length,
      // newest last; the lobby shows the latest arrivals
      players: active.slice(-60).map((p) => ({ id: p.id, nickname: p.nickname })),
      dist: reveal && q ? distribution(snap) : null,
      top: status === "leaderboard" || status === "ended" ? leaderboard(snap, 8).map(({ id, nickname, points }) => ({ id, nickname, points })) : [],
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
