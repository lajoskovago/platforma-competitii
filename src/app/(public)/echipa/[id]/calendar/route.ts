import { GAME_BLOCK_MINUTES } from "@/lib/format";
import { gameScore, publicGroupName, type PublicGame } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";
import { siteOrigin } from "@/lib/site-url";

/**
 * A team's games as a calendar subscription (iCalendar). Phones re-read it every few
 * hours, so new games and changes of time or venue reach the calendar on their own.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const supabase = createSupabasePublic();
  const [{ data: team }, { data }] = await Promise.all([
    supabase.from("public_teams").select("*").eq("team_id", id).maybeSingle(),
    supabase.from("public_games").select("*").or(`home_team_id.eq.${id},away_team_id.eq.${id}`).order("starts_at").limit(300),
  ]);
  if (!team) return new Response("Not found", { status: 404 });
  const origin = await siteOrigin();
  const host = new URL(origin).host;
  const stamp = utc(new Date().toISOString());

  const events = ((data ?? []) as PublicGame[]).map((g) => {
    const home = g.home_name ?? g.home_label ?? "?";
    const away = g.away_name ?? g.away_label ?? "?";
    const s = gameScore(g);
    const summary = s ? `🏀 ${home} ${s.home}–${s.away} ${away}` : `🏀 ${home} – ${away}`;
    const end = new Date(Date.parse(g.starts_at) + GAME_BLOCK_MINUTES * 60_000).toISOString();
    const where = [g.gym_name, g.gym_address, g.gym_city].filter(Boolean).join(", ");
    const what = [g.category_code, g.tournament_name, publicGroupName(g.group_name), g.label].filter(Boolean).join(" · ");
    const url = `${origin}/joc/${g.id}`;
    return [
      "BEGIN:VEVENT",
      `UID:${g.id}@${host}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${utc(g.starts_at)}`,
      `DTEND:${utc(end)}`,
      `SUMMARY:${text(summary)}`,
      where && `LOCATION:${text(where)}`,
      `DESCRIPTION:${text([what, url].filter(Boolean).join("\n"))}`,
      `URL:${url}`,
      "END:VEVENT",
    ].filter(Boolean) as string[];
  });

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FiveCourt//Program//RO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${text(`${team.team_name} (${team.category_code})`)}`,
    "X-WR-TIMEZONE:Europe/Bucharest",
    "REFRESH-INTERVAL;VALUE=DURATION:PT3H",
    "X-PUBLISHED-TTL:PT3H",
    ...events.flat(),
    "END:VCALENDAR",
  ];
  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="fivecourt-${id.slice(0, 8)}.ics"`,
      "Cache-Control": "public, max-age=900",
    },
  });
}

/** 2026-12-20T08:00:00.000Z -> 20261220T080000Z */
function utc(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function text(v: string) {
  return v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 bytes continue on the next line, starting with a space. */
function fold(line: string) {
  const bytes = new TextEncoder();
  if (bytes.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (bytes.encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}
