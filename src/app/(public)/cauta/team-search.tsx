"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

type Team = {
  team_id: string;
  team_name: string;
  club_id: string;
  club_name: string;
  club_city: string | null;
  category_code: string;
  category_scope: string;
  category_sort: number;
};

/** "Ștefănuț Târgu-Mureș" -> "stefanut targu mures" */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function TeamSearch({ teams, initial }: { teams: Team[]; initial: string }) {
  const [q, setQ] = useState(initial);
  const indexed = useMemo(
    () => teams.map((t) => ({ t, text: norm(`${t.team_name} ${t.club_name} ${t.club_city ?? ""} ${t.category_code}`) })),
    [teams],
  );
  const words = norm(q).split(" ").filter(Boolean);
  const hits = words.length ? indexed.filter((x) => words.every((w) => x.text.includes(w))).map((x) => x.t) : [];

  // one card per club, its teams in category order
  const clubs = new Map<string, { name: string; city: string | null; teams: Team[] }>();
  for (const t of hits) {
    const c = clubs.get(t.club_id) ?? { name: t.club_name, city: t.club_city, teams: [] };
    c.teams.push(t);
    clubs.set(t.club_id, c);
  }

  return (
    <div className="mt-4">
      <label className="relative block">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            window.history.replaceState(null, "", e.target.value ? `?q=${encodeURIComponent(e.target.value)}` : "/cauta");
          }}
          autoFocus
          placeholder="ex. U-BT, Star, Oradea, U14"
          aria-label="Caută echipa, clubul sau orașul"
          className="min-h-13 w-full rounded-2xl border border-subtle bg-surface py-3 pr-4 pl-12 text-base text-brand-900 shadow-sm outline-none focus:border-court-orange focus:ring-2 focus:ring-court-orange/30"
        />
      </label>

      {words.length > 0 && (
        <p className="mt-3 text-sm text-slate-500">
          {hits.length ? `${hits.length} ${hits.length === 1 ? "echipă" : "echipe"} în ${clubs.size} ${clubs.size === 1 ? "club" : "cluburi"}` : "Nicio echipă găsită."}
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[...clubs.entries()].map(([id, c]) => (
          <div key={id} className="rounded-2xl border border-subtle bg-surface p-4 shadow-sm">
            <div className="font-bold text-brand-900">{c.name}</div>
            {c.city && <div className="text-xs text-slate-500">{c.city}</div>}
            <div className="mt-3 flex flex-wrap gap-2">
              {c.teams.map((t) => (
                <Link
                  key={t.team_id}
                  href={`/echipa/${t.team_id}`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-subtle bg-subtle-fill px-3 text-sm font-semibold text-brand-900 hover:border-court-orange hover:bg-court-orange/10"
                >
                  <span className="font-extrabold tabular-nums">{t.category_code}</span>
                  {t.category_scope === "national" && <span className="text-xs text-slate-500">Național</span>}
                  {t.team_name !== c.name && <span className="max-w-40 truncate text-xs font-medium text-slate-600">{t.team_name}</span>}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
