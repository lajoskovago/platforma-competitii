import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUserManager } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { ORG_ROLES, ORG_ROLE_HELP, ORG_ROLE_LABEL, type OrganiserRole } from "@/lib/roles";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { grantRole, revokeRole } from "./actions";

export const metadata: Metadata = { title: "Oameni și roluri" };

const ACTION_LABEL: Record<string, string> = { grant: "a primit", revoke: "a pierdut", migrate: "preluat din vechiul sistem:" };

export default async function RolesPage() {
  const me = await requireUserManager();
  const supabase = await createSupabaseServer();
  const admin = createSupabaseAdmin();

  const [{ data: organisers }, { data: roles }, { data: people }, { data: owners }, { data: log }] = await Promise.all([
    supabase.from("organisers").select("code, name, kind").order("kind", { ascending: false }).order("code"),
    // RLS: the owner sees all, organiser admins their organisers
    supabase.from("organiser_roles").select("id, organiser, user_id, role, city, granted_at"),
    admin.from("profiles").select("id, full_name, email, city").order("full_name"),
    admin.from("profiles").select("full_name, email").eq("role", "master_admin"),
    supabase.from("role_changes").select("*").order("at", { ascending: false }).limit(40),
  ]);

  const manageable = (organisers ?? []).filter(
    (o) => me.isMaster || me.orgRoles.some((r) => r.organiser === o.code && r.role === "organiser_admin"),
  );
  const nameOf = (id: string) => {
    const p = (people ?? []).find((x) => x.id === id);
    return p?.full_name || p?.email || "?";
  };
  const grantable = ORG_ROLES.filter((r) => me.isMaster || r !== "organiser_admin");

  return (
    <>
      <PageTitle back="/admin" sub="Cine administrează și cine face nominalizări, pentru fiecare organizator">
        Oameni și roluri
      </PageTitle>

      <Card className="space-y-1 text-sm">
        <p>
          <strong>Proprietarul platformei:</strong> {(owners ?? []).map((o) => o.full_name || o.email).join(", ")}. Are toate
          drepturile la toți organizatorii.
        </p>
        <p className="text-slate-600">
          Conturile (invitare, editare, ștergere) le gestionează doar proprietarul și administratorii de organizator.
          Antrenorii și administratorii de club se asociază din pagina fiecărui utilizator.
        </p>
      </Card>

      <details className="mt-3 rounded-xl border border-subtle bg-surface px-4 py-2 text-sm">
        <summary className="cursor-pointer font-semibold text-navy">Ce poate face fiecare rol</summary>
        <ul className="mt-2 space-y-1 pb-2">
          {ORG_ROLES.map((r) => (
            <li key={r}>
              <strong>{ORG_ROLE_LABEL[r]}:</strong> {ORG_ROLE_HELP[r]}
            </li>
          ))}
        </ul>
      </details>

      {manageable.map((o) => {
        const here = (roles ?? []).filter((r) => r.organiser === o.code);
        return (
          <section key={o.code}>
            <SectionTitle>
              {o.name} <span className="font-normal text-muted">({o.code})</span>
            </SectionTitle>
            <Card className="space-y-4">
              {ORG_ROLES.map((role) => {
                const holders = here.filter((r) => r.role === role);
                return (
                  <div key={role}>
                    <h3 className="text-sm font-bold text-navy">{ORG_ROLE_LABEL[role]}</h3>
                    {holders.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        {role === "organiser_admin" ? "Doar proprietarul platformei." : "Nimeni."}
                      </p>
                    ) : (
                      <ul className="mt-1 divide-y divide-slate-100">
                        {holders.map((h) => (
                          <li key={h.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                            <span className="min-w-0">
                              <Link href={`/admin/utilizatori/${h.user_id}`} className="font-medium underline">
                                {nameOf(h.user_id)}
                              </Link>
                              {h.city && <Badge tone="amber">doar {h.city}</Badge>}
                            </span>
                            {(me.isMaster || role !== "organiser_admin") && (
                              <ActionForm action={revokeRole} className="" confirm={`Retrageți rolul pentru ${nameOf(h.user_id)}?`}>
                                <input type="hidden" name="id" value={h.id} />
                                <SubmitButton variant="secondary" full={false}>
                                  Retrage
                                </SubmitButton>
                              </ActionForm>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}

              <details className="rounded-lg border border-subtle px-3 py-2">
                <summary className="cursor-pointer text-sm font-semibold text-brand-700">+ Acordă un rol în {o.code}</summary>
                <ActionForm action={grantRole} className="mt-3 space-y-3" resetOnSuccess>
                  <input type="hidden" name="organiser" value={o.code} />
                  <Field label="Persoana">
                    <select name="user_id" required defaultValue="" className={inputClass}>
                      <option value="" disabled>
                        Alegeți…
                      </option>
                      {(people ?? []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name || p.email} · {p.email}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Rol">
                    <select name="role" required defaultValue="" className={inputClass}>
                      <option value="" disabled>
                        Alegeți…
                      </option>
                      {grantable.map((r: OrganiserRole) => (
                        <option key={r} value={r}>
                          {ORG_ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Oraș (doar pentru nominalizări oficiali de masă și transmisiuni video)" hint="Gol = toate meciurile organizatorului">
                    <input name="city" placeholder="ex. Oradea" className={inputClass} />
                  </Field>
                  <SubmitButton>Acordă rolul</SubmitButton>
                </ActionForm>
              </details>
            </Card>
          </section>
        );
      })}

      <SectionTitle>Istoricul modificărilor</SectionTitle>
      <Card className="p-0!">
        {(log ?? []).length === 0 ? (
          <p className="p-4 text-sm text-slate-500">Nicio modificare încă.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {(log ?? []).map((l) => (
              <li key={l.id} className="px-4 py-2">
                <span className="text-xs text-muted">{formatDateTime(l.at)}</span>
                <div>
                  <strong>{l.target_name ?? "?"}</strong> {ACTION_LABEL[l.action] ?? l.action}{" "}
                  {ORG_ROLE_LABEL[l.role as OrganiserRole] ?? l.role}
                  {l.organiser && <> · {l.organiser}</>}
                  {l.city && <> · doar {l.city}</>}
                  {l.actor_name && <span className="text-muted"> · de {l.actor_name}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
