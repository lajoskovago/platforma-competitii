import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Empty, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import { ClubLogoEditor } from "@/components/club-logo-editor";
import { clubLogoUrl } from "@/lib/public-site";
import { confirmClub, createTeam, deleteClub, deleteTeam, mergeClub, updateClub, updateTeam } from "../../actions";

/** Admins: edit a club (name, city, region) and its teams. */
export default async function ClubPage({ params, searchParams }: PageProps<"/admin/cluburi/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const { mutata, unit } = (await searchParams) as { mutata?: string; unit?: string };
  const supabase = await createSupabaseServer();
  const [{ data: club }, { data: teams }, { data: categories }, { data: groups }, { data: managers }, { data: clubs }] =
    await Promise.all([
    supabase.from("clubs").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("teams")
      .select("id, name, category_id, category:categories(code, name, scope, sort_order), group_teams(group_id)")
      .eq("club_id", id),
    supabase.from("categories").select("id, code, name, scope").order("sort_order"),
    // the team / group editor is for Turneul 1 (later groups are formed from its results)
    supabase
      .from("group_overview")
      .select("group_id, group_name, category_id, sort_order")
      .eq("tournament_name", "Turneul 1")
      .order("sort_order"),
    supabase.from("club_managers").select("user_id").eq("club_id", id),
    supabase.from("clubs").select("id, name, city").order("name"),
  ]);
  if (!club) notFound();

  const { data: adminNames } = (managers ?? []).length
    ? await supabase.from("profile_names").select("id, full_name").in("id", (managers ?? []).map((m) => m.user_id))
    : { data: [] };
  const sorted = [...(teams ?? [])].sort(
    (a, b) => (a.category?.sort_order ?? 0) - (b.category?.sort_order ?? 0) || a.name.localeCompare(b.name, "ro"),
  );
  const groupsOf = (categoryId: string) => (groups ?? []).filter((g) => g.category_id === categoryId);
  const groupName = (gid: string | undefined) => (groups ?? []).find((g) => g.group_id === gid)?.group_name;

  return (
    <>
      <PageTitle back="/admin/cluburi" sub={[club.city, club.region].filter(Boolean).join(" · ")}>
        {club.name}
      </PageTitle>

      {unit && (
        <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          ✅ Clubul duplicat a fost unit cu acest club: echipele, jucătorii și administratorii lui sunt acum aici.
        </p>
      )}
      {club.needs_review && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Club nou, înregistrat de un utilizator</p>
          <p className="mt-0.5 text-xs">
            Dacă este un club nou, confirmați-l. Dacă există deja sub alt nume, uniți-l cu clubul existent (mai jos).
          </p>
          <ActionForm action={confirmClub} className="mt-2">
            <input type="hidden" name="club_id" value={club.id} />
            <SubmitButton variant="secondary">Confirmă clubul</SubmitButton>
          </ActionForm>
        </div>
      )}
      {mutata && (
        <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          ✅ Echipa „{mutata}” a fost mutată la acest club, cu grupa și meciurile ei.
        </p>
      )}

      <SectionTitle>Logo</SectionTitle>
      <Card>
        <ClubLogoEditor clubId={club.id} clubName={club.name} logoUrl={clubLogoUrl(club.logo_path)} />
      </Card>

      <SectionTitle>Date club</SectionTitle>
      <Card>
        <ActionForm action={updateClub}>
          <input type="hidden" name="club_id" value={club.id} />
          <Field label="Nume club">
            <input name="name" defaultValue={club.name} required className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Oraș">
              <input name="city" defaultValue={club.city ?? ""} className={inputClass} />
            </Field>
            <Field label="Regiune">
              <select name="region" defaultValue={club.region ?? ""} className={inputClass}>
                <option value="">—</option>
                <option value="SR5">SR5</option>
                <option value="SR6">SR6</option>
              </select>
            </Field>
          </div>
          <SubmitButton>Salvează clubul</SubmitButton>
        </ActionForm>
      </Card>

      <SectionTitle>Echipe ({sorted.length})</SectionTitle>
      {sorted.length === 0 ? (
        <Empty>Clubul nu are încă echipe.</Empty>
      ) : (
        <Card className="divide-y divide-slate-100 p-0!">
          {sorted.map((t) => {
            const currentGroup =
              t.group_teams.find((m) => (groups ?? []).some((g) => g.group_id === m.group_id))?.group_id ?? "";
            const regional = t.category?.scope === "regional";
            return (
              <details key={t.id}>
                <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{t.name}</span>
                    <span className="block text-xs text-slate-500">
                      {regional ? "Regional" : "Național"} {t.category?.code}
                      {regional && (currentGroup ? ` · ${groupName(currentGroup)}` : " · fără grupă")}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-brand-700">Editează</span>
                </summary>
                <div className="space-y-3 bg-slate-50 px-4 py-3">
                  <ActionForm action={updateTeam}>
                    <input type="hidden" name="team_id" value={t.id} />
                    <input type="hidden" name="old_club_id" value={club.id} />
                    <input type="hidden" name="old_group_id" value={currentGroup} />
                    <Field label="Nume echipă" hint="Cum apare în program">
                      <input name="name" defaultValue={t.name} required className={inputClass} />
                    </Field>
                    <Field label="Clubul" hint="Mutarea păstrează grupa, meciurile și antrenorii echipei">
                      <select name="club_id" defaultValue={club.id} className={inputClass}>
                        {(clubs ?? []).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.city ? ` (${c.city})` : ""}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {regional ? (
                      <Field label="Grupă (Turneul 1)">
                        <select name="group_id" defaultValue={currentGroup} className={inputClass}>
                          <option value="">— fără grupă —</option>
                          {groupsOf(t.category_id).map((g) => (
                            <option key={g.group_id} value={g.group_id!}>
                              {g.group_name}
                            </option>
                          ))}
                        </select>
                      </Field>
                    ) : (
                      <input type="hidden" name="group_id" value="" />
                    )}
                    <SubmitButton>Salvează echipa</SubmitButton>
                  </ActionForm>
                  <ActionForm action={deleteTeam} confirm={`Ștergeți echipa ${t.name}?`}>
                    <input type="hidden" name="team_id" value={t.id} />
                    <SubmitButton variant="danger">Șterge echipa</SubmitButton>
                  </ActionForm>
                </div>
              </details>
            );
          })}
        </Card>
      )}

      <SectionTitle>Echipă nouă</SectionTitle>
      <div className="space-y-2">
        {(["national", "regional"] as const).map((scope) => (
          <Card key={scope}>
            <details>
              <summary className="cursor-pointer py-1 font-medium">
                {scope === "national" ? "+ Echipă în Campionatul Național" : "+ Echipă în campionatul regional"}
              </summary>
              <ActionForm action={createTeam} resetOnSuccess className="mt-3">
                <input type="hidden" name="club_id" value={club.id} />
                <Field label={scope === "national" ? "Categoria (Campionatul Național)" : "Categoria (regional)"}>
                  <select name="category_id" required defaultValue="" className={inputClass}>
                    <option value="" disabled>
                      Alegeți categoria…
                    </option>
                    {(categories ?? [])
                      .filter((c) => c.scope === scope)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {scope === "national" ? "Național" : "Regional"} {c.code} – {c.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Nume echipă" hint="ex. numele clubului, sau cu un sufix (Alb, 2, U14…)">
                  <input name="name" required defaultValue={club.name} className={inputClass} />
                </Field>
                {scope === "regional" && (
                  <Field label="Grupă (Turneul 1, opțional)">
                    <select name="group_id" defaultValue="" className={inputClass}>
                      <option value="">— fără grupă —</option>
                      {(categories ?? [])
                        .filter((c) => c.scope === "regional")
                        .map((c) => (
                          <optgroup key={c.id} label={c.code}>
                            {groupsOf(c.id).map((g) => (
                              <option key={g.group_id} value={g.group_id!}>
                                {c.code} · {g.group_name}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                    </select>
                  </Field>
                )}
                <SubmitButton>{scope === "national" ? "Adaugă echipa națională" : "Adaugă echipa"}</SubmitButton>
              </ActionForm>
            </details>
          </Card>
        ))}
      </div>

      <SectionTitle>Administratori club</SectionTitle>
      <Card className="text-sm">
        {(adminNames ?? []).length === 0 ? (
          <p className="text-slate-500">Clubul nu are administrator.</p>
        ) : (
          <ul className="space-y-1">
            {(adminNames ?? []).map((a) => (
              <li key={a.id}>
                <Link href={`/admin/utilizatori/${a.id}`} className="underline">
                  {a.full_name}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-slate-500">Administratorii se adaugă din pagina utilizatorului (Utilizatori).</p>
      </Card>

      <SectionTitle>Unește cu alt club (duplicat)</SectionTitle>
      <Card>
        <ActionForm
          action={mergeClub}
          confirm={`Uniți ${club.name} cu clubul ales? Echipele, jucătorii și administratorii trec la clubul ales, iar ${club.name} se șterge.`}
        >
          <input type="hidden" name="club_id" value={club.id} />
          <Field label="Clubul existent" hint="Echipele, jucătorii (cu licențele lor) și administratorii trec la acest club">
            <select name="into_club_id" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                Alegeți clubul…
              </option>
              {(clubs ?? [])
                .filter((c) => c.id !== club.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.city ? ` (${c.city})` : ""}
                  </option>
                ))}
            </select>
          </Field>
          <SubmitButton variant="danger">Unește și șterge acest club</SubmitButton>
        </ActionForm>
      </Card>

      <SectionTitle>Ștergere club</SectionTitle>
      {sorted.length === 0 ? (
        <ActionForm
          action={deleteClub}
          confirm={`Ștergeți definitiv clubul ${club.name}?${(adminNames ?? []).length ? " Administratorii lui nu vor mai fi legați de niciun club." : ""}`}
        >
          <input type="hidden" name="club_id" value={club.id} />
          <SubmitButton variant="danger">Șterge clubul</SubmitButton>
        </ActionForm>
      ) : (
        <p className="text-sm text-slate-500">
          Clubul poate fi șters doar după ce echipele lui sunt mutate la alt club (câmpul „Clubul” de la fiecare echipă)
          sau șterse.
        </p>
      )}
    </>
  );
}
