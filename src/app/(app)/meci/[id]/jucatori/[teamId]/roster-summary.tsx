import { fullName, sortByJersey } from "@/lib/players";

export type SummaryRow = {
  jersey_number: string;
  is_captain: boolean;
  is_starter: boolean;
  player: { first_name: string; last_name: string } | null;
};

/** Read-only list: what the coach confirms / confirmed. */
export function RosterSummary({ rows, headCoach, assistantCoach }: { rows: SummaryRow[]; headCoach: string | null; assistantCoach: string | null }) {
  const list = sortByJersey(rows.filter((r) => r.player));
  return (
    <div className="rounded-xl border border-subtle bg-surface">
      <ol className="divide-y divide-slate-100">
        {list.map((r) => (
          <li key={r.jersey_number} className="flex items-center gap-3 px-3 py-2">
            <span className="w-8 text-right font-mono text-lg font-bold tabular-nums text-brand-900">{r.jersey_number}</span>
            <span className="min-w-0 flex-1 truncate">
              {fullName(r.player!)}
              {r.is_captain && <span className="ml-1 font-bold text-brand-700">(C)</span>}
            </span>
            {r.is_starter && <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[11px] font-bold text-white">5 start</span>}
          </li>
        ))}
      </ol>
      <p className="border-t border-subtle px-3 py-2 text-sm text-slate-600">
        Antrenor principal: <strong>{headCoach || "—"}</strong>
        {assistantCoach && (
          <>
            {" "}
            · Antrenor secund: <strong>{assistantCoach}</strong>
          </>
        )}
      </p>
    </div>
  );
}
