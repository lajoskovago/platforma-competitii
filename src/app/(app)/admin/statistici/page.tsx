import type { ReactNode } from "react";
import { PageTitle, SectionTitle } from "@/components/ui";
import { seasonStart } from "@/lib/activity-report";
import { requireMaster } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { WeeklyBars } from "./weekly-bars";

type Stats = {
  users: Record<"total" | "active30" | "active7" | "new30" | "coaches" | "club_managers" | "referees" | "table_officials" | "terms_current", number>;
  clubs: number;
  teams: number;
  players: Record<"total" | "consent" | "licence" | "birth" | "on_team", number>;
  games: Record<"total" | "played" | "upcoming" | "digital" | "streams", number>;
  by_org: { org: string; played: number; digital: number; total: number }[];
  weekly: { week: string; played: number; digital: number; new_users: number }[];
  practice_sheets: number;
  team_lists: number;
  fans: Record<"devices" | "follows" | "active30" | "app_devices", number>;
  news: number;
  quiz: number;
  feedback: number;
};

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function Tile({ label, value, note }: { label: string; value: number | string; note?: ReactNode }) {
  return (
    <div className="rounded-xl border border-subtle bg-surface p-3 shadow-sm">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-0.5 text-2xl font-extrabold text-brand-900 tabular-nums">{value}</div>
      {note && <div className="mt-0.5 text-xs text-slate-500 tabular-nums">{note}</div>}
    </div>
  );
}

function Meter({ label, part, whole }: { label: string; part: number; whole: number }) {
  const p = pct(part, whole);
  return (
    <li className="py-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-slate-700">{label}</span>
        <span className="text-slate-600 tabular-nums">
          <b className="text-brand-900">{p}%</b> · {part} din {whole}
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${label}: ${p}%`}>
        <div className="h-full rounded-full bg-brand-900" style={{ width: `${p}%` }} />
      </div>
    </li>
  );
}

/** Owner only: how much the platform is used (counts only, no personal data). */
export default async function StatisticiPage() {
  await requireMaster();
  const since = seasonStart();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("owner_stats", { p_since: since });
  if (error || !data) throw new Error(error?.message ?? "Statisticile nu au putut fi încărcate");
  const s = data as unknown as Stats;
  const [y, m, d] = since.split("-");

  return (
    <>
      <PageTitle sub={`Doar pentru tine · sezonul de la ${d}.${m}.${y} · doar numere, fără date personale`}>Statistici</PageTitle>

      <SectionTitle>Utilizatori</SectionTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Conturi" value={s.users.total} note={`+${s.users.new30} în ultimele 30 de zile`} />
        <Tile label="Activi (30 zile)" value={s.users.active30} note={`${s.users.active7} în ultimele 7 zile`} />
        <Tile label="Antrenori · manageri club" value={`${s.users.coaches} · ${s.users.club_managers}`} />
        <Tile label="Arbitri · oficiali de masă" value={`${s.users.referees} · ${s.users.table_officials}`} />
      </div>

      <SectionTitle>Public</SectionTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Telefoane care urmăresc echipe" value={s.fans.devices} note={`${s.fans.active30} active în 30 de zile`} />
        <Tile label="Echipe urmărite (total)" value={s.fans.follows} />
        <Tile label="Notificări în aplicație" value={s.fans.app_devices} note="telefoane cu cont" />
        <Tile label="Știri publicate" value={s.news} note="în acest sezon" />
      </div>
      <p className="mt-2 text-xs text-slate-500">Vizitatorii site-ului (câți, de unde, ce pagini) vor apărea după ce adăugăm Umami.</p>

      <SectionTitle>Meciuri în acest sezon</SectionTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Jucate" value={s.games.played} note={`${s.games.upcoming} programate`} />
        <Tile label="Cu foaie digitală" value={s.games.digital} note={`${pct(s.games.digital, s.games.played)}% din cele jucate`} />
        <Tile label="Cu transmisiune video" value={s.games.streams} />
        <Tile label="Liste L-12 generate" value={s.team_lists} note={`${s.practice_sheets} meciuri de test`} />
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <WeeklyBars title="Meciuri jucate pe săptămână" unit="meciuri" points={s.weekly.map((w) => ({ week: w.week, value: w.played }))} />
        <WeeklyBars title="Foi digitale încheiate pe săptămână" unit="foi" points={s.weekly.map((w) => ({ week: w.week, value: w.digital }))} />
        <WeeklyBars title="Conturi noi pe săptămână" unit="conturi" points={s.weekly.map((w) => ({ week: w.week, value: w.new_users }))} />
        <div className="rounded-xl border border-subtle bg-surface p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-brand-900">Foaie digitală, pe organizator</h3>
          {s.by_org.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Niciun meci în acest sezon.</p>
          ) : (
            <ul className="mt-1 divide-y divide-subtle">
              {s.by_org.map((o) => (
                <Meter key={o.org} label={o.org} part={o.digital} whole={o.played} />
              ))}
            </ul>
          )}
        </div>
      </div>

      <SectionTitle>Cluburi și jucători</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="grid grid-cols-3 gap-3 self-start">
          <Tile label="Cluburi" value={s.clubs} />
          <Tile label="Echipe" value={s.teams} />
          <Tile label="Jucători" value={s.players.total} />
        </div>
        <div className="rounded-xl border border-subtle bg-surface p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-brand-900">Date complete</h3>
          <ul className="mt-1 divide-y divide-subtle">
            <Meter label="Acordul părintelui" part={s.players.consent} whole={s.players.total} />
            <Meter label="Legitimație FRB" part={s.players.licence} whole={s.players.total} />
            <Meter label="Data nașterii" part={s.players.birth} whole={s.players.total} />
            <Meter label="Asignați la o echipă" part={s.players.on_team} whole={s.players.total} />
            <Meter label="Conturi cu termenii acceptați" part={s.users.terms_current} whole={s.users.total} />
          </ul>
        </div>
      </div>

      <SectionTitle>Altele</SectionTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Teste de regulament trimise" value={s.quiz} />
        <Tile label="Feedback nerezolvat" value={s.feedback} />
      </div>
    </>
  );
}
