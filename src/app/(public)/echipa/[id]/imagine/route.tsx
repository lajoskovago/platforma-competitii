import { formatTime } from "@/lib/format";
import { ORANGE, ogCard, teamFontSize } from "@/lib/og-card";
import { gameScore, longDay, type PublicGame } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";

export const runtime = "nodejs";

/** Link preview of a team: its name, club and category, and the next game (or the last result). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return ogCard({ children: <div style={{ display: "flex", fontSize: 72, fontWeight: 800 }}>Echipă</div> });
  const supabase = createSupabasePublic();
  const [{ data: team }, { data }] = await Promise.all([
    supabase.from("public_teams").select("*").eq("team_id", id).maybeSingle(),
    supabase.from("public_games").select("*").or(`home_team_id.eq.${id},away_team_id.eq.${id}`).order("starts_at").limit(200),
  ]);
  if (!team) return ogCard({ children: <div style={{ display: "flex", fontSize: 72, fontWeight: 800 }}>Echipă</div> });

  const games = (data ?? []) as PublicGame[];
  const next = games.find((g) => !g.is_done);
  const last = [...games].reverse().find((g) => gameScore(g));
  const opponent = (g: PublicGame) => (g.home_team_id === id ? (g.away_name ?? g.away_label) : (g.home_name ?? g.home_label)) ?? "—";
  let line = "";
  if (next) line = `Următorul meci: ${longDay(next.starts_at)}, ${formatTime(next.starts_at)} · cu ${opponent(next)}`;
  else if (last) {
    const s = gameScore(last)!;
    const [mine, theirs] = last.home_team_id === id ? [s.home, s.away] : [s.away, s.home];
    line = `Ultimul meci: ${mine}–${theirs} cu ${opponent(last)}`;
  }

  return ogCard({
    label: team.category_code,
    footer: "⭐ Urmărește echipa și primești notificări pe telefon",
    maxAge: 600,
    children: (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", fontSize: teamFontSize(team.team_name) + 10, fontWeight: 800, lineHeight: 1.08 }}>{team.team_name}</div>
        <div style={{ display: "flex", fontSize: 32, color: "#CBD5E1" }}>
          {[team.club_name !== team.team_name ? team.club_name : null, team.club_city, team.category_name].filter(Boolean).join(" · ")}
        </div>
        {line && <div style={{ display: "flex", fontSize: 32, color: ORANGE, fontWeight: 800, marginTop: 8 }}>{line}</div>}
      </div>
    ),
  });
}
