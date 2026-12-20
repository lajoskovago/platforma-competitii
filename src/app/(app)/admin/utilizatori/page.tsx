import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AutoFilterForm } from "@/components/auto-filter-form";
import { Chips } from "@/components/game-list";
import { Badge, Card, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { TeamSelect } from "@/components/team-select";
import { UserRoleFields } from "@/components/user-role-fields";
import { requireUserViewer } from "@/lib/auth";
import { ORG_ROLE_SHORT } from "@/lib/roles";
import { TABLE_SKILLS, TABLE_SKILL_LABEL, formatDateTime, sevenDaysAgo, type TableSkill } from "@/lib/format";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { inviteUser } from "../actions";

const TYPES = [
  { key: "", label: "Toți" },
  { key: "new", label: "Noi (7 zile)" },
  { key: "admin", label: "Cu roluri" },
  { key: "club", label: "Admin club" },
  { key: "coach", label: "Antrenori" },
  { key: "referee", label: "Arbitri" },
  { key: "table", label: "Oficiali de masă" },
];

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/utilizatori">) {
  const me = await requireUserViewer();
  // regional admins (competition managers): read-only, only the people of their regions
  const readOnly = !me.canManageUsers;
  const myRegions: string[] = me.adminRegions;
  const { q = "", tip = "", regiune = "", oras = "", calificare = "" } = (await searchParams) as Record<
    string,
    string | undefined
  >;
  const supabase = await createSupabaseServer();
  const admin = createSupabaseAdmin();

  const [
    { data: profiles },
    { data: coaches },
    { data: managers },
    { data: authUsers },
    { data: clubs },
    { data: teams },
    { data: orgRoles },
  ] = await Promise.all([
      supabase.from("profiles").select("*").order("full_name"),
      supabase.from("team_coaches").select("user_id, team:teams(name, club:clubs(region), category:categories(code, scope))"),
      supabase.from("club_managers").select("user_id, club:clubs(name, region)"),
      admin.auth.admin.listUsers({ perPage: 1000 }),
      supabase.from("clubs").select("id, name").order("name"),
      supabase.from("teams").select("id, name, category:categories(name, sort_order, scope)").order("name"),
      admin.from("organiser_roles").select("user_id, organiser, role, city"),
    ]);
  const rolesOf = (id: string) => (orgRoles ?? []).filter((r) => r.user_id === id);

  const lastSignIn = new Map((authUsers?.users ?? []).map((u) => [u.id, u.last_sign_in_at]));
  const needle = q.toLowerCase();
  const weekAgo = sevenDaysAgo();
  const norm = (v: string) =>
    v
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .trim();
  const cities = [...new Set((profiles ?? []).map((p) => p.city?.trim()).filter(Boolean) as string[])].sort((a, b) =>
    a.localeCompare(b, "ro"),
  );
  const inMyRegions = (p: { id: string; region: string | null }) =>
    (!!p.region && myRegions.includes(p.region)) ||
    (coaches ?? []).some((c) => c.user_id === p.id && myRegions.includes(c.team?.club?.region ?? "")) ||
    (managers ?? []).some((m) => m.user_id === p.id && myRegions.includes(m.club?.region ?? ""));
  const visible = readOnly ? (profiles ?? []).filter(inMyRegions) : (profiles ?? []);
  const list = visible.filter((p) => {
    if (needle && !p.full_name.toLowerCase().includes(needle) && !p.email.toLowerCase().includes(needle)) return false;
    if (regiune && p.region !== regiune) return false;
    if (oras && norm(p.city ?? "") !== norm(oras)) return false;
    if (calificare && !(p.table_skills ?? []).includes(calificare)) return false;
    if (tip === "new") return new Date(p.created_at).getTime() > weekAgo;
    if (tip === "admin") return p.role !== "user" || rolesOf(p.id).length > 0;
    if (tip === "club") return (managers ?? []).some((m) => m.user_id === p.id);
    if (tip === "coach") return (coaches ?? []).some((c) => c.user_id === p.id);
    if (tip === "referee") return p.is_referee;
    if (tip === "table") return p.is_table_official;
    return true;
  });
  if (tip === "new") list.sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <>
      <PageTitle sub={readOnly ? `${visible.length} conturi din ${myRegions.join(", ")}` : `${profiles?.length ?? 0} conturi`}>
        Utilizatori
      </PageTitle>

      {readOnly ? (
        <p className="mb-3 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
          Vedeți antrenorii, administratorii de club, arbitrii și oficialii din {myRegions.join(", ")}. Pentru conturi noi sau
          modificări, scrieți proprietarului platformei.
        </p>
      ) : (
      <>
      <Link
        href="/admin/roluri"
        className="mb-3 flex items-center justify-between rounded-xl border border-subtle bg-surface px-4 py-3 text-sm font-semibold text-navy shadow-sm"
      >
        <span>🛡️ Oameni și roluri: administratori și nominalizări pe organizatori</span>
        <span aria-hidden>→</span>
      </Link>

      <Card>
        <details>
          <summary className="cursor-pointer py-1 font-semibold text-brand-700">+ Invită un utilizator</summary>
          <ActionForm action={inviteUser} className="mt-3 space-y-3">
            <Field label="Email">
              <input name="email" type="email" required className={inputClass} />
            </Field>
            <Field label="Nume și prenume">
              <input name="full_name" required className={inputClass} />
            </Field>
            <Field label="Telefon (opțional)">
              <input name="phone" type="tel" className={inputClass} />
            </Field>
            <Field label="Administrator de club (opțional)" hint="Poate adăuga antrenori și organiza pentru echipele clubului">
              <select name="club_id" defaultValue="" className={inputClass}>
                <option value="">— nu —</option>
                {(clubs ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Antrenor la echipa (opțional)" hint="Alte echipe se pot adăuga după creare, din pagina utilizatorului">
              <TeamSelect name="team_id" teams={teams ?? []} placeholder="— nu —" />
            </Field>
            <UserRoleFields isMaster={me.isMaster} />
            <p className="text-xs text-slate-500">Utilizatorul primește un email cu un link pentru a-și seta parola.</p>
            <SubmitButton>Trimite invitația</SubmitButton>
          </ActionForm>
        </details>
      </Card>

      <p className="mt-3 text-sm text-slate-600">
        Arbitrii și oficialii se pot înregistra singuri la{" "}
        <Link href="/inregistrare-oficiali" className="text-brand-700 underline">
          /inregistrare-oficiali
        </Link>
        .
      </p>
      </>
      )}

      <SectionTitle>Conturi</SectionTitle>
      <Chips
        items={TYPES}
        active={tip}
        href={(k) => {
          const p = new URLSearchParams();
          if (k) p.set("tip", k);
          if (q) p.set("q", q);
          if (regiune) p.set("regiune", regiune);
          if (oras) p.set("oras", oras);
          if (calificare) p.set("calificare", calificare);
          const s = p.toString();
          return s ? `/admin/utilizatori?${s}` : "/admin/utilizatori";
        }}
      />
      <AutoFilterForm className="mb-3 space-y-2" showClear={!!(q || regiune || oras || calificare)}>
        {tip && <input type="hidden" name="tip" value={tip} />}
        <input name="q" type="search" defaultValue={q} placeholder="Caută după nume sau email…" className={inputClass} />
        <div className="grid grid-cols-3 gap-2">
          <select name="regiune" defaultValue={regiune} aria-label="Regiune" className={inputClass}>
            <option value="">Regiune</option>
            {(readOnly ? myRegions : ["SR5", "SR6"]).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select name="oras" defaultValue={oras} aria-label="Oraș" className={inputClass}>
            <option value="">Oraș</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select name="calificare" defaultValue={calificare} aria-label="Calificare" className={inputClass}>
            <option value="">Calificare</option>
            {TABLE_SKILLS.map((k) => (
              <option key={k} value={k}>
                {TABLE_SKILL_LABEL[k]}
              </option>
            ))}
          </select>
        </div>

      </AutoFilterForm>
      <p className="mb-2 text-sm text-slate-500">{list.length} rezultate</p>

      <Card className="divide-y divide-slate-100 p-0!">
        {list.map((p) => {
          const teams = (coaches ?? []).filter((c) => c.user_id === p.id);
          const clubsOf = (managers ?? []).filter((m) => m.user_id === p.id);
          const active = !!lastSignIn.get(p.id);
          const body = (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{p.full_name || p.email}</span>
                <span className="flex flex-wrap justify-end gap-1">
                  {p.role === "master_admin" && <Badge tone="blue">proprietar</Badge>}
                  {rolesOf(p.id).map((r) => (
                    <Badge key={r.organiser + r.role} tone={r.role.startsWith("nominations") ? "amber" : "blue"}>
                      {ORG_ROLE_SHORT[r.role]} {r.organiser}
                    </Badge>
                  ))}
                  {p.is_referee && <Badge tone="green">arbitru {p.region}</Badge>}
                  {p.is_table_official && <Badge tone="green">oficial {p.region}</Badge>}
                  {!active && <Badge tone="amber">invitat</Badge>}
                </span>
              </div>
              <div className="text-xs text-slate-500">
                {p.email}
                {readOnly && p.phone && <> · 📞 {p.phone}</>}
                {p.city && <> · 📍 {p.city}</>} · creat {formatDateTime(p.created_at)}
              </div>
              {(p.table_skills ?? []).length > 0 && (
                <div className="mt-1 text-xs text-slate-600">
                  {(p.table_skills ?? []).map((k) => TABLE_SKILL_LABEL[k as TableSkill] ?? k).join(" · ")}
                </div>
              )}
              {(teams.length > 0 || clubsOf.length > 0) && (
                <div className="mt-1 text-xs text-slate-600">
                  {clubsOf.map((c) => `🏢 ${c.club?.name}`).join(" · ")}
                  {clubsOf.length > 0 && teams.length > 0 && " · "}
                  {teams
                    .map((t) => `${t.team?.category?.scope === "national" ? "N-" : ""}${t.team?.category?.code} ${t.team?.name}`)
                    .join(" · ")}
                </div>
              )}
            </>
          );
          return readOnly ? (
            <div key={p.id} className="px-4 py-3">
              {body}
            </div>
          ) : (
            <Link key={p.id} href={`/admin/utilizatori/${p.id}`} className="block px-4 py-3 active:bg-slate-50">
              {body}
            </Link>
          );
        })}
        {list.length === 0 && <p className="px-4 py-3 text-sm text-slate-500">Niciun rezultat.</p>}
      </Card>
    </>
  );
}
