import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { assignableTeams, clubTeams, playerClubs, teamLabel } from "@/lib/player-access";
import { fullName, medicalStatus, sortByJersey } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createPlayer } from "./actions";
import { PlayerFields, TeamChecks } from "./player-form";

export default async function PlayersPage({ searchParams }: PageProps<"/jucatori">) {
  const sp = await searchParams;
  const user = await requireUser();
  const clubs = await playerClubs(user);

  if (!clubs.length) {
    return (
      <>
        <PageTitle>Jucători</PageTitle>
        <Card>
          <p className="text-sm text-slate-600">Nu sunteți antrenor sau administrator al unui club.</p>
        </Card>
      </>
    );
  }

  const clubParam = typeof sp.club === "string" ? sp.club : "";
  const club = clubs.find((c) => c.id === clubParam) ?? clubs[0];
  const teamFilter = typeof sp.echipa === "string" ? sp.echipa : "";

  const supabase = await createSupabaseServer();
  const [teams, { data: players }] = await Promise.all([
    clubTeams(club.id),
    supabase
      .from("players")
      .select("id, licence, first_name, last_name, birth_date, jersey_number, medical_valid_until, player_teams(team_id)")
      .eq("club_id", club.id)
      .order("last_name")
      .order("first_name"),
  ]);
  const all = players ?? [];
  const teamName = new Map(teams.map((t) => [t.id, `${t.category?.code ?? ""} ${t.name}`.trim()]));
  const shown = all.filter((p) =>
    teamFilter === "" ? true : teamFilter === "fara" ? p.player_teams.length === 0 : p.player_teams.some((t) => t.team_id === teamFilter),
  );
  const list = teamFilter && teamFilter !== "fara" ? sortByJersey(shown) : shown;
  const noMedical = shown.filter((p) => !medicalStatus(p.medical_valid_until).ok).length;
  const assignable = assignableTeams(user, club.id, teams).map((t) => ({ id: t.id, label: teamLabel(t) }));

  const href = (echipa: string) => `/jucatori?club=${club.id}${echipa ? `&echipa=${echipa}` : ""}`;
  const chip = (key: string, label: string, n: number) => (
    <Link
      key={key}
      href={href(key)}
      className={`inline-flex min-h-9 shrink-0 items-center rounded-full border px-3 text-sm ${
        teamFilter === key ? "border-orange-600 bg-orange-600 text-white" : "border-slate-300 bg-white text-slate-700"
      }`}
    >
      {label} <span className="ml-1 opacity-70">{n}</span>
    </Link>
  );

  return (
    <>
      <PageTitle sub={`${club.name}${club.city ? ` · ${club.city}` : ""}`}>Jucători</PageTitle>

      {clubs.length > 1 && (
        <form className="mb-4 flex gap-2">
          <select name="club" defaultValue={club.id} className={inputClass} aria-label="Clubul">
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold">Arată</button>
        </form>
      )}

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {chip("", "Toți", all.length)}
        {teams.map((t) => chip(t.id, teamName.get(t.id)!, all.filter((p) => p.player_teams.some((x) => x.team_id === t.id)).length))}
        {chip("fara", "Fără echipă", all.filter((p) => p.player_teams.length === 0).length)}
      </div>

      <details className="mt-4" open={all.length === 0}>
        <summary className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-orange-600 text-sm font-semibold text-white">
          + Adaugă un jucător
        </summary>
        <Card className="mt-2">
          <ActionForm action={createPlayer} resetOnSuccess>
            <input type="hidden" name="club_id" value={club.id} />
            <PlayerFields />
            <TeamChecks
              teams={assignable}
              checked={new Set(teamFilter && teamFilter !== "fara" ? [teamFilter] : assignable.length === 1 ? [assignable[0].id] : [])}
            />
            <p className="text-xs text-slate-500">
              Licența se generează automat (anul nașterii + număr) și rămâne aceeași în toate sezoanele.
            </p>
            <SubmitButton>Adaugă jucătorul</SubmitButton>
          </ActionForm>
        </Card>
      </details>

      <SectionTitle>
        {shown.length} {shown.length === 1 ? "jucător" : "jucători"}
        {noMedical > 0 && <span className="ml-2 normal-case text-amber-700">· {noMedical} fără viză medicală valabilă</span>}
      </SectionTitle>
      {list.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-500">Niciun jucător aici încă.</p>
        </Card>
      ) : (
        <Card className="divide-y divide-slate-100 p-0!">
          {list.map((p) => {
            const med = medicalStatus(p.medical_valid_until);
            return (
              <Link key={p.id} href={`/jucatori/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-900 font-mono text-sm font-bold text-white">
                  {p.jersey_number ?? "–"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{fullName(p)}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {p.licence && p.birth_date ? `${p.licence} · ${p.birth_date.slice(0, 4)}` : "Date incomplete"}
                    {p.player_teams.length > 0 && ` · ${p.player_teams.map((t) => teamName.get(t.team_id) ?? "").join(", ")}`}
                  </span>
                </span>
                {med.tone !== "green" && (
                  <span className="shrink-0">
                    <Badge tone={med.tone}>{med.ok ? "Viza expiră" : p.medical_valid_until ? "Viză expirată" : "Fără viză"}</Badge>
                  </span>
                )}
              </Link>
            );
          })}
        </Card>
      )}
    </>
  );
}
