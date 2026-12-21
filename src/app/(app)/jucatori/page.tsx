import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import {
  Badge,
  Card,
  PageTitle,
  SectionTitle,
  inputClass,
} from "@/components/ui";
import { requireUser } from "@/lib/auth";
import {
  assignableTeams,
  clubTeams,
  playerClubs,
  teamLabel,
} from "@/lib/player-access";
import { formatDay, fullName, medicalStatus, sortByJersey } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createPlayer, createPlayersFromList } from "./actions";
import { BulkMedical } from "./bulk-medical";
import { confirmClubData } from "../cont/actions";
import { PlayerFields, TeamChecks } from "./player-form";

export default async function PlayersPage({
  searchParams,
}: PageProps<"/jucatori">) {
  const sp = await searchParams;
  const user = await requireUser();
  const clubs = await playerClubs(user);

  if (!clubs.length) {
    return (
      <>
        <PageTitle>Jucători</PageTitle>
        <Card>
          <p className="text-sm text-slate-600">
            Nu sunteți antrenor sau administrator al unui club.
          </p>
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
      .select(
        "id, licence, first_name, last_name, birth_date, jersey_number, medical_valid_until, frb_licence_file, frb_eid_url, player_teams(team_id), player_consents(revoked_at)",
      )
      .eq("club_id", club.id)
      .order("last_name")
      .order("first_name"),
  ]);
  const all = players ?? [];
  const teamName = new Map(
    teams.map((t) => [t.id, `${t.category?.code ?? ""} ${t.name}`.trim()]),
  );
  const hasConsent = (p: (typeof all)[number]) =>
    p.player_consents.some((c) => !c.revoked_at);
  const hasLicence = (p: (typeof all)[number]) =>
    !!(p.frb_licence_file || p.frb_eid_url);
  // filters besides "one team": players still missing something (also linked from the "Primii pași" checklist)
  const missing: Record<string, (p: (typeof all)[number]) => boolean> = {
    fara: (p) => p.player_teams.length === 0,
    "fara-acord": (p) => !hasConsent(p),
    "fara-data": (p) => !p.birth_date,
    "fara-legitimatie": (p) => !hasLicence(p),
    // no clearance, expired, or expiring soon
    "fara-viza": (p) => medicalStatus(p.medical_valid_until).tone !== "green",
  };
  const missingFilter = missing[teamFilter];
  const shown = all.filter((p) =>
    teamFilter === ""
      ? true
      : missingFilter
        ? missingFilter(p)
        : p.player_teams.some((t) => t.team_id === teamFilter),
  );
  const list = teamFilter && !missingFilter ? sortByJersey(shown) : shown;
  const noMedical = shown.filter(
    (p) => !medicalStatus(p.medical_valid_until).ok,
  ).length;
  const noConsent = shown.filter((p) => !hasConsent(p)).length;
  const mustConfirm = !user.isAdmin && !user.clubDataConfirmedAt;
  const assignable = assignableTeams(user, club.id, teams).map((t) => ({
    id: t.id,
    label: teamLabel(t),
  }));

  const href = (echipa: string) =>
    `/jucatori?club=${club.id}${echipa ? `&echipa=${echipa}` : ""}`;
  const chip = (key: string, label: string, n: number) => (
    <Link
      key={key}
      href={href(key)}
      className={`inline-flex min-h-9 shrink-0 items-center rounded-full border px-3 text-sm ${
        teamFilter === key
          ? "border-brand-600 bg-brand-600 text-white"
          : "border-slate-300 bg-white text-slate-700"
      }`}
    >
      {label} <span className="ml-1 opacity-70">{n}</span>
    </Link>
  );

  return (
    <>
      <PageTitle sub={`${club.name}${club.city ? ` · ${club.city}` : ""}`}>
        Jucători
      </PageTitle>

      {clubs.length > 1 && (
        <form className="mb-4 flex gap-2">
          <select
            name="club"
            defaultValue={club.id}
            className={inputClass}
            aria-label="Clubul"
          >
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button className="min-h-11 rounded-lg border border-navy bg-surface text-navy hover:bg-subtle-fill px-4 text-sm font-semibold">
            Arată
          </button>
        </form>
      )}

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {chip("", "Toți", all.length)}
        {teams.map((t) =>
          chip(
            t.id,
            teamName.get(t.id)!,
            all.filter((p) => p.player_teams.some((x) => x.team_id === t.id))
              .length,
          ),
        )}
        {chip(
          "fara",
          "Fără echipă",
          all.filter((p) => p.player_teams.length === 0).length,
        )}
        {all.some((p) => !hasConsent(p)) &&
          chip(
            "fara-acord",
            "⚠ Fără acord",
            all.filter((p) => !hasConsent(p)).length,
          )}
        {all.some((p) => !p.birth_date) &&
          chip(
            "fara-data",
            "Fără dată de naștere",
            all.filter((p) => !p.birth_date).length,
          )}
        {all.some((p) => !hasLicence(p)) &&
          chip(
            "fara-legitimatie",
            "Fără legitimație",
            all.filter((p) => !hasLicence(p)).length,
          )}
        {all.some(missing["fara-viza"]) &&
          chip(
            "fara-viza",
            "Viza medicală",
            all.filter(missing["fara-viza"]).length,
          )}
      </div>

      {all.length > 0 &&
        !teamFilter &&
        (() => {
          const todo = [
            {
              key: "fara",
              label: "fără echipă (nu pot fi aleși pe listă)",
              n: all.filter(missing.fara).length,
            },
            {
              key: "fara-viza",
              label: "fără viză medicală valabilă sau care expiră curând",
              n: all.filter(missing["fara-viza"]).length,
            },
            {
              key: "fara-acord",
              label: "fără acordul părintelui",
              n: all.filter(missing["fara-acord"]).length,
            },
            {
              key: "fara-data",
              label: "fără dată de naștere",
              n: all.filter(missing["fara-data"]).length,
            },
            {
              key: "fara-legitimatie",
              label: "fără legitimație FRB",
              n: all.filter(missing["fara-legitimatie"]).length,
            },
          ].filter((t) => t.n > 0);
          return todo.length ? (
            <Card className="mt-3 border-amber-200! bg-amber-50/60!">
              <p className="text-sm font-bold text-brand-900">De rezolvat</p>
              <ul className="mt-1 divide-y divide-amber-100">
                {todo.map((t) => (
                  <li key={t.key}>
                    <Link
                      href={href(t.key)}
                      className="flex min-h-11 items-center justify-between gap-3 text-sm"
                    >
                      <span>
                        <strong className="tabular-nums">{t.n}</strong>{" "}
                        {t.n === 1 ? "jucător" : "jucători"} {t.label}
                      </span>
                      <span className="text-slate-400" aria-hidden>
                        ›
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null;
        })()}

      {mustConfirm && (
        <Card className="mt-4 border-amber-300! bg-amber-50!">
          <p className="text-sm font-semibold text-amber-900">
            Înainte de a adăuga jucători
          </p>
          <p className="mt-1 text-sm text-amber-900">
            Puteți adăuga jucătorii acum, iar acordul părintelui îl cereți apoi:
            se semnează direct pe telefon, din pagina fiecărui jucător („✍️
            Semnează acordul”). Jucătorii fără acord sunt marcați în listă;{" "}
            <Link
              href="/acord-parinti"
              target="_blank"
              className="font-semibold underline"
            >
              vezi textul acordului
            </Link>
            .
          </p>
          <ActionForm action={confirmClubData} className="mt-3 space-y-3">
            <label className="flex items-start gap-2.5 text-sm text-amber-950">
              <input
                type="checkbox"
                name="confirm"
                required
                className="mt-0.5 size-5 shrink-0 accent-brand-700"
              />
              <span>
                Confirm că pentru jucătorii pe care îi introduc clubul are
                acordul părintelui sau al tutorelui (ori al jucătorului major),
                sau că îl voi obține prin semnarea acordului în platformă.
              </span>
            </label>
            <SubmitButton>Confirm</SubmitButton>
          </ActionForm>
        </Card>
      )}

      <details className="mt-4" open={all.length === 0 && !mustConfirm}>
        <summary className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-court-orange-strong hover:bg-court-orange-strong-hover text-sm font-bold text-white">
          + Adaugă un jucător
        </summary>
        <Card className="mt-2">
          <ActionForm action={createPlayer} resetOnSuccess>
            <input type="hidden" name="club_id" value={club.id} />
            <PlayerFields />
            <TeamChecks
              teams={assignable}
              checked={
                new Set(
                  teamFilter && !missingFilter
                    ? [teamFilter]
                    : assignable.length === 1
                      ? [assignable[0].id]
                      : [],
                )
              }
            />
            <p className="text-xs text-slate-500">
              Licența se generează automat (anul nașterii + număr) și rămâne
              aceeași în toate sezoanele.
            </p>
            <SubmitButton>Adaugă jucătorul</SubmitButton>
          </ActionForm>
        </Card>
      </details>

      <details className="mt-2">
        <summary className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-navy bg-surface text-sm font-semibold text-navy hover:bg-subtle-fill">
          📋 Adaugă mai mulți jucători odată
        </summary>
        <Card className="mt-2">
          <ActionForm action={createPlayersFromList} resetOnSuccess>
            <input type="hidden" name="club_id" value={club.id} />
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Lista (câte un jucător pe rând)
              </span>
              <textarea
                name="list"
                required
                rows={8}
                placeholder={
                  "6 – Popescu Andrei\n7 – Ionescu Mihai, 12.03.2014\nStan Vlad 10"
                }
                className={`${inputClass} font-mono text-sm`}
              />
              <span className="mt-1 block text-xs text-slate-500">
                Numărul de tricou și data nașterii sunt opționale. Întâi numele
                de familie, apoi prenumele. Puteți lipi lista din WhatsApp sau
                Excel.
              </span>
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Sex
              </span>
              <select
                name="gender"
                required
                defaultValue=""
                className={inputClass}
              >
                <option value="" disabled>
                  Alegeți…
                </option>
                <option value="M">Masculin</option>
                <option value="F">Feminin</option>
              </select>
            </label>
            <TeamChecks
              teams={assignable}
              checked={
                new Set(
                  teamFilter && !missingFilter
                    ? [teamFilter]
                    : assignable.length === 1
                      ? [assignable[0].id]
                      : [],
                )
              }
            />
            <SubmitButton>Adaugă jucătorii</SubmitButton>
          </ActionForm>
        </Card>
      </details>

      {shown.length > 1 && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-navy bg-surface text-sm font-semibold text-navy hover:bg-subtle-fill">
            🩺 Viza medicală pentru mai mulți jucători
          </summary>
          <Card className="mt-2">
            <BulkMedical
              players={list.map((p) => ({
                id: p.id,
                name: `${p.jersey_number ? `#${p.jersey_number} ` : ""}${fullName(p)}`,
                note: p.medical_valid_until
                  ? `până la ${formatDay(p.medical_valid_until)}`
                  : "fără viză",
              }))}
            />
          </Card>
        </details>
      )}

      <SectionTitle>
        {shown.length} {shown.length === 1 ? "jucător" : "jucători"}
        {noMedical > 0 && (
          <span className="ml-2 normal-case text-amber-700">
            · {noMedical} fără viză medicală valabilă
          </span>
        )}
        {noConsent > 0 && (
          <span className="ml-2 normal-case text-amber-700">
            · {noConsent} fără acordul părintelui
          </span>
        )}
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
              <Link
                key={p.id}
                href={`/jucatori/${p.id}`}
                className={`flex items-center gap-3 px-4 py-3 hover:bg-slate-50 ${hasConsent(p) ? "" : "border-l-4 border-l-amber-400"}`}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-900 font-mono text-sm font-bold text-white">
                  {p.jersey_number ?? "–"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {fullName(p)}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {p.licence && p.birth_date
                      ? `${p.licence} · ${p.birth_date.slice(0, 4)}`
                      : "Date incomplete"}
                    {p.player_teams.length > 0 &&
                      ` · ${p.player_teams.map((t) => teamName.get(t.team_id) ?? "").join(", ")}`}
                  </span>
                  {(!hasConsent(p) || med.tone !== "green") && (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {!hasConsent(p) && (
                        <Badge tone="amber">✍️ Cere acordul</Badge>
                      )}
                      {med.tone !== "green" && (
                        <Badge tone={med.tone}>
                          {med.ok
                            ? "Viza expiră"
                            : p.medical_valid_until
                              ? "Viză expirată"
                              : "Fără viză"}
                        </Badge>
                      )}
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </Card>
      )}
    </>
  );
}
