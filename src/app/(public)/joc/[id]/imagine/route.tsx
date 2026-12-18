import { formatTime } from "@/lib/format";
import { NAVY, ORANGE, ogCard, teamFontSize } from "@/lib/og-card";
import { gameScore, longDay, periodLabel, publicGroupName, type PublicGame } from "@/lib/public-site";
import { createSupabasePublic, LIVE_TTL } from "@/lib/supabase/public";

export const runtime = "nodejs";

/**
 * Link preview of a game (WhatsApp, Facebook): the two teams with the score
 * (final, or live from the digital scoresheet), or the date and the venue before it starts.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return ogCard({ children: <Title text="Meci" /> });
  const supabase = createSupabasePublic({ revalidate: LIVE_TTL });
  const [{ data }, { data: liveData }] = await Promise.all([
    supabase.from("public_games").select("*").eq("id", id).maybeSingle(),
    supabase.rpc("public_game_live", { p_game_id: id }),
  ]);
  const g = data as PublicGame | null;
  if (!g) return ogCard({ children: <Title text="Meci" /> });

  const live = liveData as { status: "live" | "ended"; period: number; home: number; away: number } | null;
  const final = gameScore(g);
  const playing = live?.status === "live";
  const score = playing || (live && !final) ? { home: live!.home, away: live!.away } : final;

  const competition = [
    g.category_code,
    g.tournament_name,
    publicGroupName(g.group_name),
    g.label,
  ]
    .filter(Boolean)
    .join(" · ");
  const label = playing
    ? `LIVE · ${periodLabel(live!.period)}`
    : final
      ? final.forfeit
        ? "FINAL · NEPREZENTARE"
        : "FINAL"
      : `${longDay(g.starts_at)} · ${formatTime(g.starts_at)}`;
  const venue = [g.gym_name, g.gym_city].filter(Boolean).join(", ");
  const home = g.home_name ?? g.home_label ?? "—";
  const away = g.away_name ?? g.away_label ?? "—";
  const homeWins = !!score && score.home > score.away;
  const awayWins = !!score && score.away > score.home;

  return ogCard({
    label,
    labelTone: playing ? "live" : final ? "final" : "muted",
    maxAge: playing ? 30 : final ? 86400 : 600,
    footer: [competition, venue].filter(Boolean).join("  ·  "),
    children: (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <TeamRow name={home} score={score?.home} strong={!score || homeWins} />
        <div style={{ display: "flex", height: 3, background: "rgba(255,255,255,0.1)" }} />
        <TeamRow name={away} score={score?.away} strong={!score || awayWins} />
      </div>
    ),
  });
}

function TeamRow({ name, score, strong }: { name: string; score?: number; strong: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 32 }}>
      <div
        style={{
          display: "flex",
          fontSize: teamFontSize(name),
          fontWeight: 800,
          lineHeight: 1.1,
          color: strong ? "white" : "#94A3B8",
          maxWidth: score === undefined ? 1070 : 860,
        }}
      >
        {name}
      </div>
      {score !== undefined && (
        <div
          style={{
            display: "flex",
            fontSize: 96,
            fontWeight: 800,
            color: strong ? ORANGE : "#64748B",
            minWidth: 150,
            justifyContent: "flex-end",
          }}
        >
          {score}
        </div>
      )}
    </div>
  );
}

function Title({ text }: { text: string }) {
  return <div style={{ display: "flex", fontSize: 72, fontWeight: 800, color: "white", background: NAVY }}>{text}</div>;
}
