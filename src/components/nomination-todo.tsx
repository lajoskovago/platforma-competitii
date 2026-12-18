import Link from "next/link";
import type { TodoItem } from "@/lib/nomination-alerts";

const CHIP = {
  refused: { icon: "❌", label: "a refuzat", cls: "border-red-200 bg-red-50 text-red-800" },
  unanswered: { icon: "⏳", label: "nu a răspuns", cls: "border-amber-200 bg-amber-50 text-amber-900" },
  missing: { icon: "⚪", label: "", cls: "border-slate-200 bg-slate-50 text-slate-700" },
} as const;

/** One card per game, in the order of the first (most urgent) problem of each game. */
function byGame(items: TodoItem[]) {
  const games = new Map<string, { gameId: string; game: string; when: string; items: TodoItem[] }>();
  for (const i of items) {
    const g = games.get(i.gameId) ?? { gameId: i.gameId, game: i.game, when: i.when, items: [] };
    g.items.push(i);
    games.set(i.gameId, g);
  }
  return [...games.values()];
}

/**
 * Nominators: refusals, unanswered nominations (< 48 h) and games without officials (next 7 days),
 * grouped by game. On computers it sits in the right-hand column of "Meciuri".
 */
export function NominationTodo({ items, scope }: { items: TodoItem[]; scope: string }) {
  if (!items.length) return null;
  const games = byGame(items);
  return (
    <section aria-labelledby="todo-title" className="mb-4 rounded-2xl border border-red-200 bg-white p-3 shadow-sm lg:mb-0">
      <h2 id="todo-title" className="flex items-center gap-2 font-semibold text-red-900">
        <span aria-hidden className="h-2 w-2 rounded-full bg-red-600" />
        De rezolvat
        <span className="rounded-full bg-red-600 px-2 text-xs leading-5 font-bold text-white tabular-nums">{items.length}</span>
        <span className="ml-auto text-xs font-normal text-slate-500">
          {games.length} {games.length === 1 ? "meci" : "meciuri"}
        </span>
      </h2>
      <p className="mt-0.5 mb-2 text-xs text-slate-500">{scope}</p>
      <ul className="space-y-2">
        {games.map((g) => (
          <li key={g.gameId}>
            <Link
              href={`/meci/${g.gameId}#nominalizari`}
              className="block rounded-xl border border-subtle bg-white p-3 transition hover:border-red-300 hover:shadow-sm active:bg-red-50"
            >
              <span className="block text-sm font-semibold text-navy">{g.game}</span>
              <span className="block text-xs text-slate-500 tabular-nums">{g.when}</span>
              <span className="mt-2 flex flex-wrap gap-1.5">
                {g.items.map((i, k) => {
                  const c = CHIP[i.kind];
                  return (
                    <span
                      key={k}
                      title={i.reason ? `Motiv: ${i.reason}` : undefined}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${c.cls}`}
                    >
                      <span aria-hidden>{c.icon}</span>
                      {i.chip}
                      {c.label && <span className="sr-only"> {c.label}</span>}
                    </span>
                  );
                })}
              </span>
              {g.items.some((i) => i.reason) && (
                <span className="mt-1.5 block text-xs text-red-800">
                  {g.items
                    .filter((i) => i.reason)
                    .map((i) => `Motiv (${i.chip.split(" · ")[0]}): ${i.reason}`)
                    .join(" · ")}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
        <span>❌ refuzat</span>
        <span>⏳ fără răspuns (meci în &lt; 48 h)</span>
        <span>⚪ nimeni nominalizat</span>
      </p>
    </section>
  );
}
