import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Empty, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { formatDateTime } from "@/lib/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { addMarketer, createQuiz, removeMarketer } from "./actions";

export const metadata = { title: "Arena · quizuri" };

/** The club's fan quizzes: prepare them, start one in the gym, see past games and who runs them. */
export default async function QuizPage() {
  const user = await requireUser();
  if (!user.isAdmin && user.arenaClubIds.length === 0) redirect(APP_HOME);
  const supabase = await createSupabaseServer();

  const clubsQuery = supabase.from("clubs").select("id, name").order("name");
  const [{ data: clubs }, { data: quizzes }, { data: sessions }, { data: marketers }] = await Promise.all([
    user.isAdmin ? clubsQuery : clubsQuery.in("id", user.arenaClubIds),
    supabase.from("arena_quizzes").select("id, title, club_id, updated_at, arena_questions(count)").order("updated_at", { ascending: false }),
    supabase
      .from("arena_sessions")
      .select("id, pin, status, created_at, quiz:arena_quizzes(title), club_id, arena_players(count)")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase.from("club_marketers").select("club_id, user_id, profile:profiles!club_marketers_user_id_fkey(full_name, email)"),
  ]);

  const myClubs = clubs ?? [];
  // admins see every club, but only clubs that already have quizzes are listed (plus the ones they manage)
  const shown = user.isAdmin
    ? myClubs.filter((c) => user.arenaClubIds.includes(c.id) || (quizzes ?? []).some((q) => q.club_id === c.id))
    : myClubs;

  return (
    <>
      <PageTitle sub="Quiz pentru fani pe ecranul din sală: fanii răspund de pe telefon, primii 3 câștigă premii.">Arena</PageTitle>

      {(sessions ?? []).some((s) => s.status !== "ended") && (
        <Card className="mb-6 border-court-orange">
          <p className="mb-2 font-bold text-navy">Joc în desfășurare</p>
          {(sessions ?? [])
            .filter((s) => s.status !== "ended")
            .map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-3 text-sm">
                <span className="flex-1 font-semibold">
                  {s.quiz?.title}
                </span>
                <Link href={`/arena/telecomanda/${s.id}`} className="font-semibold text-navy underline">
                  Telecomanda
                </Link>
                <Link href={`/arena/ecran/${s.id}`} target="_blank" className="font-semibold text-navy underline">
                  Ecranul
                </Link>
              </div>
            ))}
        </Card>
      )}

      <SectionTitle>Quiz nou</SectionTitle>
      <Card className="mb-6">
        <ActionForm action={createQuiz} className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <Field label="Titlu">
            <input name="title" required maxLength={120} placeholder="ex. Quiz la pauză · CSM vs U-BT" className={inputClass} />
          </Field>
          <Field label="Clubul">
            <select name="club_id" required defaultValue={user.arenaClubIds[0] ?? ""} className={inputClass}>
              <option value="">Alegeți…</option>
              {myClubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <SubmitButton full={false}>Creează</SubmitButton>
        </ActionForm>
      </Card>

      {shown.length === 0 && <Empty>Încă nu există quizuri.</Empty>}
      {shown.map((club) => {
        const list = (quizzes ?? []).filter((q) => q.club_id === club.id);
        const people = (marketers ?? []).filter((m) => m.club_id === club.id);
        const canManage = user.isAdmin || user.managedClubIds.includes(club.id);
        return (
          <section key={club.id} className="mb-8">
            <SectionTitle>{club.name}</SectionTitle>
            {list.length === 0 ? (
              <Empty>Niciun quiz încă.</Empty>
            ) : (
              <Card className="mb-3 divide-y divide-slate-100 p-0!">
                {list.map((q) => (
                  <Link key={q.id} href={`/quiz/${q.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                    <span className="min-w-0 flex-1 truncate font-semibold text-navy">{q.title}</span>
                    <span className="text-sm text-slate-500 tabular-nums">{q.arena_questions[0]?.count ?? 0} întrebări</span>
                    <span aria-hidden className="text-slate-400">
                      ›
                    </span>
                  </Link>
                ))}
              </Card>
            )}
            {canManage && (
              <details className="rounded-2xl border border-slate-200 bg-white p-4">
                <summary className="cursor-pointer text-sm font-semibold text-navy">Marketing: cine pregătește quizurile ({people.length})</summary>
                <p className="mt-2 text-xs text-slate-500">Persoanele cu rol de marketing pregătesc quizuri și conduc jocul în sală. Administratorii clubului pot face asta oricum.</p>
                <ul className="mt-2 divide-y divide-slate-100 text-sm">
                  {people.map((m) => (
                    <li key={m.user_id} className="flex items-center gap-2 py-2">
                      <span className="flex-1">
                        {m.profile?.full_name || m.profile?.email} <span className="text-slate-500">{m.profile?.email}</span>
                      </span>
                      <ActionForm action={removeMarketer} className="" confirm="Scoateți rolul de marketing?">
                        <input type="hidden" name="club_id" value={club.id} />
                        <input type="hidden" name="user_id" value={m.user_id} />
                        <button className="text-sm font-semibold text-red-700">Scoate</button>
                      </ActionForm>
                    </li>
                  ))}
                </ul>
                <ActionForm action={addMarketer} resetOnSuccess className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <input type="hidden" name="club_id" value={club.id} />
                  <Field label="Email">
                    <input name="email" type="email" required className={inputClass} />
                  </Field>
                  <Field label="Nume (dacă nu are cont)">
                    <input name="full_name" className={inputClass} />
                  </Field>
                  <SubmitButton full={false} variant="secondary">
                    Adaugă
                  </SubmitButton>
                </ActionForm>
              </details>
            )}
          </section>
        );
      })}

      {(sessions ?? []).some((s) => s.status === "ended") && (
        <>
          <SectionTitle>Jocuri recente</SectionTitle>
          <Card className="divide-y divide-slate-100 p-0!">
            {(sessions ?? [])
              .filter((s) => s.status === "ended")
              .map((s) => (
                <Link key={s.id} href={`/arena/telecomanda/${s.id}`} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-slate-50">
                  <span className="min-w-0 flex-1 truncate font-semibold text-navy">{s.quiz?.title}</span>
                  <span className="text-slate-500 tabular-nums">{s.arena_players[0]?.count ?? 0} jucători</span>
                  <span className="text-slate-500">{formatDateTime(s.created_at)}</span>
                </Link>
              ))}
          </Card>
        </>
      )}
    </>
  );
}
