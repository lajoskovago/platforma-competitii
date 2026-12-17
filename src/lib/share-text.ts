import { SHARE_FOOTER } from "@/lib/brand";
import { formatTime } from "@/lib/format";
import { publicGroupName, type PublicGame } from "@/lib/public-site";
import type { GroupRanking } from "@/lib/ranking";

const dayFmt = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", weekday: "long", day: "numeric", month: "long" });
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" });
const day = (ts: string) => {
  const s = dayFmt.format(new Date(ts));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

type GroupInfo = {
  category_code: string | null;
  tournament_name: string | null;
  group_name: string | null;
  gym_name: string | null;
  gym_city: string | null;
  host_name: string | null;
};

const title = (g: GroupInfo, suffix = "") =>
  `🏀 *${[g.category_code, g.tournament_name, publicGroupName(g.group_name)].filter(Boolean).join(" · ")}${suffix}*`;

/** Games grouped by day, in order. */
function byDay(games: PublicGame[]) {
  const days = new Map<string, PublicGame[]>();
  for (const x of [...games].sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""))) {
    if (!x.starts_at) continue;
    const k = dayKey.format(new Date(x.starts_at));
    days.set(k, [...(days.get(k) ?? []), x]);
  }
  return [...days.values()];
}

/** WhatsApp message with a group's program (games still to play). */
export function groupProgramText(g: GroupInfo, games: PublicGame[], url: string) {
  const lines = [title(g)];
  if (g.gym_name) lines.push(`📍 ${g.gym_name}${g.gym_city ? `, ${g.gym_city}` : ""}`);
  if (g.host_name) lines.push(`🏠 Organizator: ${g.host_name}`);
  for (const list of byDay(games)) {
    lines.push("", `*${day(list[0].starts_at!)}*`);
    for (const x of list) lines.push(`${formatTime(x.starts_at!)}  ${x.home_name ?? "?"} – ${x.away_name ?? "?"}`);
  }
  lines.push("", `🔴 Scor live și rezultate: ${url}`, "", SHARE_FOOTER);
  return lines.join("\n");
}

/** WhatsApp message with a group's results and standings. */
export function groupResultsText(g: GroupInfo, games: PublicGame[], ranking: GroupRanking | null, teamName: (id: string) => string, url: string) {
  const lines = [title(g, " · rezultate")];
  for (const list of byDay(games.filter((x) => x.is_done))) {
    lines.push("", `*${day(list[0].starts_at!)}*`);
    for (const x of list) {
      const home = x.home_name ?? "?";
      const away = x.away_name ?? "?";
      if (x.status === "forfeit_home") lines.push(`${home} – ${away}: neprezentare ${home}`);
      else if (x.status === "forfeit_away") lines.push(`${home} – ${away}: neprezentare ${away}`);
      else lines.push(`${home} *${x.home_score ?? "-"} – ${x.away_score ?? "-"}* ${away}`);
    }
  }
  if (ranking && ranking.placings.some((p) => p.played > 0)) {
    lines.push("", `*Clasament${ranking.complete ? " final" : ""}*`);
    for (const p of ranking.placings) lines.push(`${p.place}. ${teamName(p.teamId)} – ${p.points} p (${p.won}-${p.lost})`);
  }
  lines.push("", `📊 Toate rezultatele: ${url}`, "", SHARE_FOOTER);
  return lines.join("\n");
}
