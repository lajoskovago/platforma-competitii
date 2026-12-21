import { NextResponse, type NextRequest } from "next/server";
import { checkNickname, forgetSnapshot, hashToken, newToken } from "@/lib/arena";
import { createSupabaseAdmin } from "@/lib/supabase/server";

// at most 10 joins a minute from one connection (one server instance: in memory is enough)
const recent = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return list.length > 10;
}

/** A fan joins a running session with its PIN and a nickname. Returns the secret the phone keeps. */
export async function POST(req: NextRequest) {
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] || "").trim();
  if (ip && tooMany(ip)) return NextResponse.json({ error: "Prea multe încercări. Așteptați un minut." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { pin?: unknown; nickname?: unknown } | null;
  const pin = String(body?.pin ?? "").replace(/\D/g, "");
  if (pin.length !== 6) return NextResponse.json({ error: "PIN-ul are 6 cifre." }, { status: 400 });

  const admin = createSupabaseAdmin();
  const { data: session } = await admin
    .from("arena_sessions")
    .select("id, status")
    .eq("pin", pin)
    .neq("status", "ended")
    .maybeSingle();
  if (!session) return NextResponse.json({ error: "Nu există un joc cu acest PIN." }, { status: 404 });
  if (body?.nickname === undefined) return NextResponse.json({ sessionId: session.id });

  const nick = checkNickname(String(body.nickname ?? ""));
  if ("error" in nick) return NextResponse.json({ error: nick.error }, { status: 400 });

  const token = newToken();
  const { data: player, error } = await admin
    .from("arena_players")
    .insert({ session_id: session.id, nickname: nick.nickname, token_hash: hashToken(token) })
    .select("id")
    .single();
  if (error) {
    const taken = error.code === "23505";
    return NextResponse.json({ error: taken ? "Porecla e deja folosită în acest joc. Alegeți alta." : "Nu v-am putut înscrie. Încercați din nou." }, { status: taken ? 409 : 500 });
  }
  forgetSnapshot(session.id);
  return NextResponse.json({ sessionId: session.id, playerId: player.id, token, nickname: nick.nickname });
}
