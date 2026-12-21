import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import type { CurrentUser } from "@/lib/auth";
import { playerClubs } from "@/lib/player-access";
import { createSupabaseServer } from "@/lib/supabase/server";

type Step = { key: string; label: string; done: number; total: number; href: string; hint: string };

/**
 * First steps for coaches and club managers, with progress: players added, each one on a
 * team, birth dates, parents' agreements, FRB licences. Each row opens the players who
 * still need it. Hidden for admins and once every step is complete.
 */
export async function CoachChecklist({ user }: { user: CurrentUser }) {
  if (user.isAdmin) return null;
  const clubs = await playerClubs(user);
  if (!clubs.length) return null;

  const supabase = await createSupabaseServer();
  const { data } = await supabase
    .from("players")
    .select("club_id, birth_date, frb_licence_file, frb_eid_url, player_teams(team_id), player_consents(revoked_at)")
    .in(
      "club_id",
      clubs.map((c) => c.id),
    );
  const players = data ?? [];
  const { count: devices } = await supabase
    .from("push_subscriptions")
    .select("endpoint", { count: "exact", head: true })
    .eq("user_id", user.id);

  // the links open the first club that still needs the step (most coaches have one club)
  const firstClub = (pred: (p: (typeof players)[number]) => boolean) =>
    players.find(pred)?.club_id ?? clubs[0].id;
  const link = (filter: string, pred: (p: (typeof players)[number]) => boolean) =>
    `/jucatori?club=${firstClub(pred)}${filter ? `&echipa=${filter}` : ""}`;

  const n = players.length;
  const count = (pred: (p: (typeof players)[number]) => boolean) => players.filter(pred).length;
  const onTeam = (p: (typeof players)[number]) => p.player_teams.length > 0;
  const hasBirth = (p: (typeof players)[number]) => !!p.birth_date;
  const hasConsent = (p: (typeof players)[number]) => p.player_consents.some((c) => !c.revoked_at);
  const hasLicence = (p: (typeof players)[number]) => !!(p.frb_licence_file || p.frb_eid_url);

  const steps: Step[] = [
    {
      key: "players",
      label: "Adăugați jucătorii",
      done: n > 0 ? 1 : 0,
      total: 1,
      href: link("", () => true),
      hint: n > 0 ? `${n} ${n === 1 ? "jucător" : "jucători"} în club` : "Niciun jucător încă",
    },
    {
      key: "teams",
      label: "Repartizați-i pe echipe",
      done: count(onTeam),
      total: n,
      href: link("fara", (p) => !onTeam(p)),
      hint: "ca să-i puteți alege în lotul de 12",
    },
    {
      key: "birth",
      label: "Completați datele de naștere",
      done: count(hasBirth),
      total: n,
      href: link("fara-data", (p) => !hasBirth(p)),
      hint: "necesare pentru categoria de vârstă",
    },
    {
      key: "consent",
      label: "Strângeți acordurile părinților",
      done: count(hasConsent),
      total: n,
      href: link("fara-acord", (p) => !hasConsent(p)),
      hint: "se semnează pe telefon, din pagina jucătorului",
    },
    {
      key: "licence",
      label: "Încărcați legitimațiile FRB",
      done: count(hasLicence),
      total: n,
      href: link("fara-legitimatie", (p) => !hasLicence(p)),
      hint: "poză, PDF sau cardul din portofel",
    },
    {
      key: "push",
      label: "Activați notificările pe telefon",
      done: devices ? 1 : 0,
      total: 1,
      href: "/cont#notificari",
      hint: "vă anunțăm când lista nu e gata, vizele care expiră și foaia de joc finală",
    },
  ];

  const complete = (s: Step) => s.total > 0 && s.done >= s.total;
  const finished = steps.filter(complete).length;
  if (finished === steps.length) return null;

  return (
    <details open className="mb-5 rounded-2xl border border-subtle bg-surface p-4 shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <div>
          <p className="font-bold text-brand-900">Primii pași</p>
          <p className="text-sm text-slate-500">
            {finished} din {steps.length} gata · jucătorii pregătiți pentru foaia de joc
          </p>
        </div>
        <div
          className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-subtle-fill"
          role="progressbar"
          aria-label="Progres"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={finished}
        >
          <div className="h-full rounded-full bg-court-orange" style={{ width: `${(finished / steps.length) * 100}%` }} />
        </div>
      </summary>
      <ul className="mt-3 divide-y divide-subtle">
        {steps.map((s) => {
          const ok = complete(s);
          const left = s.total - s.done;
          return (
            <li key={s.key}>
              <Link href={s.href} className="flex min-h-12 items-center gap-3 py-2 active:bg-subtle-fill">
                {ok ? (
                  <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-label="Gata" />
                ) : (
                  <Circle className="size-5 shrink-0 text-slate-300" aria-label="De făcut" />
                )}
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-semibold ${ok ? "text-slate-500" : "text-brand-900"}`}>{s.label}</span>
                  <span className="block text-xs text-slate-500">{s.hint}</span>
                </span>
                {s.key !== "players" && s.key !== "push" && n > 0 && (
                  <span className={`shrink-0 text-sm tabular-nums ${ok ? "text-emerald-700" : "font-semibold text-amber-700"}`}>
                    {ok ? `${s.done}/${s.total}` : `${left} rămași`}
                  </span>
                )}
                <span className="text-slate-400" aria-hidden>
                  ›
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
