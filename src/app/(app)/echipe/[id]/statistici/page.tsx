import { notFound } from "next/navigation";
import Link from "next/link";
import { Card, Empty, PageTitle, SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { sideName } from "@/lib/queries";
import { createSupabaseServer } from "@/lib/supabase/server";

type Row = {
  key: string;
  number: string;
  name: string;
  games: number;
  points: number;
  ft: number;
  two: number;
  three: number;
  fouls: number;
};

/** The team's season from the digital scoresheets: record and per-player points, fouls, games. */
export default async function TeamStatsPage({
  params,
}: PageProps<"/echipe/[id]/statistici">) {
  const { id } = await params;
  const user = await requireUser();
  if (!user.isAdmin && !user.teamIds.has(id)) notFound();
  const supabase = await createSupabaseServer();
  const { data: team } = await supabase
    .from("teams")
    .select("id, name, category:categories(code)")
    .eq("id", id)
    .maybeSingle();
  if (!team) notFound();

  const { data: games } = await supabase
    .from("games")
    .select(
      "id, starts_at, home_team_id, home_score, away_score, home_label, away_label, home_external, away_external, home:teams!games_home_team_id_fkey(name), away:teams!games_away_team_id_fkey(name), scoresheets(id, status, is_practice)",
    )
    .or(`home_team_id.eq.${id},away_team_id.eq.${id}`)
    .order("starts_at", { ascending: false });
  const played = (games ?? []).filter(
    (g) => g.home_score != null && g.away_score != null,
  );
  const sheets = (games ?? []).flatMap((g) =>
    g.scoresheets &&
    g.scoresheets.status === "ended" &&
    !g.scoresheets.is_practice
      ? [
          {
            sheet: g.scoresheets.id,
            side: g.home_team_id === id ? "home" : "away",
          },
        ]
      : [],
  );

  const [{ data: sp }, { data: ev }] = sheets.length
    ? await Promise.all([
        supabase
          .from("sheet_players")
          .select(
            "id, sheet_id, side, jersey_number, name, player_id, is_starter, entered_period",
          )
          .in(
            "sheet_id",
            sheets.map((s) => s.sheet),
          ),
        supabase
          .from("sheet_events")
          .select("sheet_id, sheet_player_id, kind, points")
          .in(
            "sheet_id",
            sheets.map((s) => s.sheet),
          )
          .in("kind", ["score", "foul"]),
      ])
    : [{ data: [] }, { data: [] }];

  const sideOf = new Map(sheets.map((s) => [s.sheet, s.side]));
  const mine = (sp ?? []).filter((p) => sideOf.get(p.sheet_id) === p.side);
  const rows = new Map<string, Row>();
  const rowFor = (p: (typeof mine)[number]) => {
    const key = p.player_id ?? `${p.name}`.toLocaleLowerCase("ro");
    let r = rows.get(key);
    if (!r)
      rows.set(
        key,
        (r = {
          key,
          number: p.jersey_number ?? "",
          name: p.name,
          games: 0,
          points: 0,
          ft: 0,
          two: 0,
          three: 0,
          fouls: 0,
        }),
      );
    return r;
  };
  const bySheetPlayer = new Map(mine.map((p) => [p.id, p]));
  for (const p of mine)
    if (p.is_starter || p.entered_period != null) rowFor(p).games++;
  for (const e of ev ?? []) {
    const p = e.sheet_player_id ? bySheetPlayer.get(e.sheet_player_id) : null;
    if (!p) continue;
    const r = rowFor(p);
    if (e.kind === "score") {
      r.points += e.points ?? 0;
      if (e.points === 1) r.ft++;
      else if (e.points === 2) r.two++;
      else if (e.points === 3) r.three++;
    } else r.fouls++;
  }
  const list = [...rows.values()].sort(
    (a, b) => b.points - a.points || a.name.localeCompare(b.name, "ro"),
  );

  const wins = played.filter((g) =>
    g.home_team_id === id
      ? g.home_score! > g.away_score!
      : g.away_score! > g.home_score!,
  ).length;
  const scored = played.reduce(
    (n, g) => n + (g.home_team_id === id ? g.home_score! : g.away_score!),
    0,
  );
  const conceded = played.reduce(
    (n, g) => n + (g.home_team_id === id ? g.away_score! : g.home_score!),
    0,
  );
  const th = "px-2 py-2 text-right font-semibold";
  const td = "px-2 py-2 text-right tabular-nums";

  return (
    <>
      <PageTitle
        back="/echipe"
        sub="Din foile de joc digitale încheiate în acest sezon"
      >
        Statistici {team.category?.code} {team.name}
      </PageTitle>

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Meciuri", value: played.length },
          {
            label: "Victorii – înfrângeri",
            value: `${wins} – ${played.length - wins}`,
          },
          {
            label: "Puncte marcate – primite",
            value: `${scored} – ${conceded}`,
          },
        ].map((t) => (
          <Card key={t.label} className="text-center">
            <div className="text-xl font-extrabold text-brand-900 tabular-nums">
              {t.value}
            </div>
            <div className="text-xs text-slate-500">{t.label}</div>
          </Card>
        ))}
      </div>

      <SectionTitle>
        Jucători ({sheets.length}{" "}
        {sheets.length === 1 ? "foaie digitală" : "foi digitale"})
      </SectionTitle>
      {list.length === 0 ? (
        <Empty>Încă nu există meciuri încheiate pe foaia digitală.</Empty>
      ) : (
        <Card className="overflow-x-auto p-0!">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-2 py-2 text-left font-semibold">Jucător</th>
                <th className={th}>Meciuri</th>
                <th className={th}>Puncte</th>
                <th className={th}>Medie</th>
                <th className={th}>1p</th>
                <th className={th}>2p</th>
                <th className={th}>3p</th>
                <th className={th}>Greșeli</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.key} className="border-t border-subtle">
                  <td className="px-2 py-2">
                    <span className="mr-1.5 font-mono text-xs text-slate-500">
                      {r.number && `#${r.number}`}
                    </span>
                    <span className="font-medium text-brand-900">{r.name}</span>
                  </td>
                  <td className={td}>{r.games}</td>
                  <td className={`${td} font-bold`}>{r.points}</td>
                  <td className={td}>
                    {r.games ? (r.points / r.games).toFixed(1) : "–"}
                  </td>
                  <td className={td}>{r.ft}</td>
                  <td className={td}>{r.two}</td>
                  <td className={td}>{r.three}</td>
                  <td className={td}>{r.fouls}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {played.length > 0 && (
        <>
          <SectionTitle>Rezultate</SectionTitle>
          <Card className="divide-y divide-slate-100 p-0!">
            {played.map((g) => {
              const home = g.home_team_id === id;
              const won = home
                ? g.home_score! > g.away_score!
                : g.away_score! > g.home_score!;
              return (
                <Link
                  key={g.id}
                  href={`/meci/${g.id}`}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50"
                >
                  <span
                    className={`w-6 text-center text-xs font-bold ${won ? "text-emerald-700" : "text-red-700"}`}
                  >
                    {won ? "V" : "Î"}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {home ? "vs" : "la"}{" "}
                    {home
                      ? sideName(g, "away", g.away)
                      : sideName(g, "home", g.home)}
                    <span className="block text-xs text-slate-500">
                      {formatDateTime(g.starts_at)}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums">
                    {home ? g.home_score : g.away_score} –{" "}
                    {home ? g.away_score : g.home_score}
                  </span>
                </Link>
              );
            })}
          </Card>
        </>
      )}
    </>
  );
}
