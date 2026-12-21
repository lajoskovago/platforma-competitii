import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { notifyFansNews } from "@/lib/fan-push";
import { remindMissingResults, remindUnanswered } from "@/lib/nomination-alerts";
import { remindCoachLists } from "@/lib/coach-push";

export const runtime = "nodejs";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !given || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

/**
 * Hourly reminders for referees / table officials (each sent once, see official_notices):
 *   - nomination still unanswered 48 hours before the game
 *   - game finished about 2 hours ago (start + 4 h) and still without a result
 * and, for fans, news scheduled for today that are linked to the teams they follow.
 * Called by the scheduled GitHub Action (Authorization: Bearer CRON_SECRET).
 */
export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [unanswered, results, news, lists] = await Promise.all([
    remindUnanswered(),
    remindMissingResults(),
    notifyFansNews(),
    remindCoachLists("soon"),
  ]);
  return NextResponse.json({ unanswered, results, news, lists });
}
