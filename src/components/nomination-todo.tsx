import Link from "next/link";
import type { TodoItem } from "@/lib/nomination-alerts";

const ICON = { refused: "❌", unanswered: "⏳", missing: "⚪" } as const;

/** Nominators: refusals, unanswered nominations (< 48 h) and games without officials (next 7 days). */
export function NominationTodo({ items, scope }: { items: TodoItem[]; scope: string }) {
  if (!items.length) return null;
  return (
    <section className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3">
      <h2 className="font-semibold text-red-900">De rezolvat ({items.length})</h2>
      <p className="mb-2 text-xs text-red-800">{scope}</p>
      <ul className="space-y-1.5">
        {items.map((i, k) => (
          <li key={k}>
            <Link
              href={`/meci/${i.gameId}#nominalizari`}
              className="block rounded-lg bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-red-100 active:bg-red-50"
            >
              <span className="font-medium">
                {ICON[i.kind]} {i.title}
              </span>
              <span className="block text-xs text-slate-600">{i.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
