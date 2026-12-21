import Link from "next/link";
import type { GroupRanking } from "@/lib/ranking";
import { TeamMark } from "./team-mark";

/** Group standings: place, team, played / won / lost, points for–against, difference, ranking points. */
export function StandingsTable({ ranking, teamName }: { ranking: GroupRanking; teamName: (id: string) => string }) {
  const started = ranking.placings.some((p) => p.played > 0);
  return (
    <div>
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="text-[11px] uppercase tracking-wide text-slate-500">
            <th className="w-7 py-2 text-left font-medium sm:w-8">#</th>
            <th className="py-2 text-left font-medium">Echipa</th>
            <th className="w-7 py-2 text-center font-medium" title="Meciuri jucate">
              M
            </th>
            <th className="w-7 py-2 text-center font-medium" title="Victorii">
              V
            </th>
            <th className="w-7 py-2 text-center font-medium" title="Înfrângeri">
              Î
            </th>
            <th className="hidden w-20 py-2 text-center font-medium sm:table-cell" title="Puncte marcate – primite">
              Coșuri
            </th>
            <th className="w-10 py-2 text-center font-medium" title="Diferența de puncte">
              +/-
            </th>
            <th className="w-9 py-2 text-center font-medium" title="Puncte în clasament">
              Pct
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {ranking.placings.map((p) => {
            const diff = p.pointsFor - p.pointsAgainst;
            const leader = started && p.place === 1 && (ranking.complete || !ranking.byFinals);
            return (
              <tr key={p.teamId}>
                <td className="py-2.5">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      leader ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {started ? p.place : "–"}
                  </span>
                </td>
                <td className="py-2.5 pr-1">
                  <Link href={`/echipa/${p.teamId}`} className="flex min-w-0 items-center gap-2 hover:underline" title={teamName(p.teamId)}>
                    <TeamMark name={teamName(p.teamId)} teamId={p.teamId} size="sm" className="hidden sm:inline-flex" />
                    <span className="min-w-0 truncate font-medium text-slate-800">{teamName(p.teamId)}</span>
                  </Link>
                </td>
                <td className="py-2.5 text-center tabular-nums text-slate-600">{p.played}</td>
                <td className="py-2.5 text-center tabular-nums text-slate-600">{p.won}</td>
                <td className="py-2.5 text-center tabular-nums text-slate-600">{p.lost}</td>
                <td className="hidden py-2.5 text-center tabular-nums text-slate-500 sm:table-cell">
                  {p.played ? `${p.pointsFor}–${p.pointsAgainst}` : "–"}
                </td>
                <td className={`py-2.5 text-center tabular-nums ${diff > 0 ? "text-emerald-700" : diff < 0 ? "text-rose-700" : "text-slate-500"}`}>
                  {p.played ? `${diff > 0 ? "+" : ""}${diff}` : "–"}
                </td>
                <td className="py-2.5 text-center font-bold tabular-nums text-slate-900">{p.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
