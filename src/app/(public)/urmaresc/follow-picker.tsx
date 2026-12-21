"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SupportHint, toggleFollow, toggleFollowClub, useFollows } from "@/components/public/follow";

type Team = {
  team_id: string;
  team_name: string;
  club_name: string;
  club_city: string | null;
  category_code: string;
  category_name: string;
  category_scope: string;
  category_sort: number;
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function FollowPicker({ teams, clubs = [] }: { teams: Team[]; clubs?: { id: string; name: string; slug: string }[] }) {
  const f = useFollows();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("");
  const label = (t: Team) => (t.category_scope === "national" ? `Național ${t.category_code}` : t.category_code);
  const cats = useMemo(() => [...new Map(teams.map((t) => [label(t), t.category_sort])).entries()].sort((a, b) => a[1] - b[1]).map(([c]) => c), [teams]);
  const mine = teams.filter((t) => f.teamIds.includes(t.team_id));
  const shown = teams.filter(
    (t) => (!cat || label(t) === cat) && (!q.trim() || norm(`${t.team_name} ${t.club_name} ${t.club_city ?? ""}`).includes(norm(q.trim()))),
  );

  return (
    <div className="mt-5 space-y-6">
      {f.support !== "ok" && f.support !== "loading" && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <SupportHint support={f.support} />
        </div>
      )}
      {f.message && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-900">{f.message}</p>}

      {f.clubIds.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">Cluburile urmărite</h2>
          <div className="divide-y divide-slate-100 rounded-2xl border border-subtle bg-surface">
            {clubs
              .filter((c) => f.clubIds.includes(c.id))
              .map((c) => (
                <div key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Link href={`/cluburi/${c.slug}`} className="min-w-0 flex-1 truncate font-semibold text-navy hover:underline">
                    {c.name}
                  </Link>
                  <button
                    type="button"
                    disabled={f.busy}
                    onClick={() => void toggleFollowClub(c.id)}
                    className="min-h-9 rounded-full bg-accent-400 px-3 text-sm font-bold text-brand-900 disabled:opacity-60"
                  >
                    ★ Urmăresc
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-display text-xl font-bold tracking-wide text-brand-900 uppercase">Urmăresc</h2>
        {mine.length ? (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {mine.map((t) => (
              <Row key={t.team_id} t={t} label={label(t)} following busy={f.busy} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
            {f.support === "loading" ? "Se încarcă…" : "Nu urmăriți încă nicio echipă pe acest dispozitiv."}
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-2 font-display text-xl font-bold tracking-wide text-brand-900 uppercase">Alegeți echipa</h2>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Caută echipa, clubul sau orașul…"
          className="mb-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base"
        />
        <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {["", ...cats].map((c) => (
            <button
              key={c || "all"}
              type="button"
              onClick={() => setCat(c)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-base font-bold tracking-wide ${
                cat === c ? "bg-brand-900 text-white" : "border border-slate-200 bg-white text-brand-900"
              }`}
            >
              {c || "Toate"}
            </button>
          ))}
        </div>
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {shown.slice(0, 200).map((t) => (
            <Row key={t.team_id} t={t} label={label(t)} following={f.teamIds.includes(t.team_id)} busy={f.busy || f.support !== "ok"} />
          ))}
          {!shown.length && <li className="p-4 text-center text-sm text-slate-500">Nicio echipă găsită.</li>}
        </ul>
      </section>
    </div>
  );
}

function Row({ t, label, following, busy }: { t: Team; label: string; following: boolean; busy: boolean }) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <Link href={`/echipa/${t.team_id}`} className="min-w-0 flex-1">
        <span className="block truncate font-medium text-slate-800">{t.team_name}</span>
        <span className="block truncate text-xs text-slate-500">
          {label} · {t.club_name}
          {t.club_city ? `, ${t.club_city}` : ""}
        </span>
      </Link>
      <button
        type="button"
        disabled={busy}
        onClick={() => void toggleFollow(t.team_id)}
        aria-pressed={following}
        aria-label={following ? `Nu mai urmări ${t.team_name}` : `Urmărește ${t.team_name}`}
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl disabled:opacity-50 ${
          following ? "bg-accent-400 text-brand-900" : "border border-slate-300 text-slate-400"
        }`}
      >
        {following ? "★" : "☆"}
      </button>
    </li>
  );
}
