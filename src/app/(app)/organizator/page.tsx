import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Empty, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createOrganiser } from "./actions";

export const metadata: Metadata = { title: "Campionate proprii" };

export default async function OrganisersPage() {
  const user = await requireUser();
  if (!user.isMaster && user.customOrganisers.length === 0) redirect(APP_HOME);
  if (!user.isMaster && user.customOrganisers.length === 1) redirect(`/organizator/${user.customOrganisers[0]}`);

  const supabase = await createSupabaseServer();
  let query = supabase.from("organisers").select("code, name, slug, region, published").eq("kind", "custom").order("name");
  if (!user.isMaster) query = query.in("code", user.customOrganisers);
  const [{ data: organisers }, { data: comps }] = await Promise.all([
    query,
    supabase.from("competitions").select("organiser, status"),
  ]);

  return (
    <>
      <PageTitle sub="Ligi și campionate organizate de alții decât FRB, cu administratorii și imaginea lor proprie">
        Campionate proprii
      </PageTitle>

      {(organisers ?? []).length === 0 ? (
        <Empty>Nu există încă niciun organizator.</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {(organisers ?? []).map((o) => {
            const mine = (comps ?? []).filter((c) => c.organiser === o.code);
            return (
              <li key={o.code}>
                <Link href={`/organizator/${o.code}`} className="block rounded-2xl border border-subtle bg-surface p-4 hover:border-brand-300">
                  <p className="font-display text-lg font-bold text-navy">{o.name}</p>
                  <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-slate-500">
                    {o.published ? <Badge tone="green">public</Badge> : <Badge tone="amber">ascuns</Badge>}
                    {o.region && <Badge>{o.region}</Badge>}
                    <span>
                      {mine.length} {mine.length === 1 ? "competiție" : "competiții"}
                    </span>
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {user.isMaster && (
        <section>
          <SectionTitle>Organizator nou</SectionTitle>
          <Card>
            <ActionForm action={createOrganiser} className="grid gap-3 sm:grid-cols-2">
              <Field label="Numele organizatorului">
                <input name="name" required minLength={3} placeholder="ex. Liga de Baschet Amator Târgu Mureș" className={inputClass} />
              </Field>
              <Field label="Adresa paginii" hint="fivecourt…/c/adresa · doar litere mici, cifre și cratimă">
                <input name="slug" placeholder="ex. liga-amator-tg-mures" pattern="[a-z0-9]+(-[a-z0-9]+)*" className={inputClass} />
              </Field>
              <Field label="Zona" hint="Ce arbitri și oficiali pot lucra la meciurile lor (mai târziu)">
                <select name="region" defaultValue="" className={inputClass}>
                  <option value="">Nicio zonă</option>
                  <option value="SR5">SR5</option>
                  <option value="SR6">SR6</option>
                </select>
              </Field>
              <div className="flex items-end">
                <SubmitButton>Creează organizatorul</SubmitButton>
              </div>
            </ActionForm>
            <p className="mt-3 text-xs text-slate-500">
              După creare, dați-i un administrator din pagina organizatorului (sau din Utilizatori → Roluri). Pagina publică
              rămâne ascunsă până o publicați.
            </p>
          </Card>
        </section>
      )}
    </>
  );
}
