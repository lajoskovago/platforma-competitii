import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Empty, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { brandAssetUrl } from "@/lib/competitions";
import { ORG_ROLE_LABEL } from "@/lib/roles";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { grantRole, revokeRole } from "../../admin/roluri/actions";
import {
  addGym,
  addSponsor,
  createCompetition,
  deleteOrganiser,
  removeBrandImage,
  removeSponsor,
  setOrganiserPublished,
  updateOrganiser,
  uploadBrandImage,
} from "../actions";
import { BrandImageEditor } from "../brand-image-editor";

export const metadata: Metadata = { title: "Organizator" };

export default async function OrganiserPage({ params }: PageProps<"/organizator/[code]">) {
  const { code } = await params;
  const user = await requireUser();
  if (!user.isMaster && !user.customOrganisers.includes(code)) redirect(APP_HOME);

  const supabase = await createSupabaseServer();
  const { data: org } = await supabase
    .from("organisers")
    .select("code, name, slug, region, about, website, logo_path, banner_path, accent, published, kind")
    .eq("code", code)
    .maybeSingle();
  if (!org || org.kind !== "custom") notFound();

  const [{ data: comps }, { data: sponsors }, { data: roles }] = await Promise.all([
    supabase.from("competitions").select("id, name, season, status").eq("organiser", code).order("sort_order").order("created_at"),
    supabase.from("sponsors").select("id, name, url, logo_path, competition_id").eq("organiser", code).order("position"),
    supabase.from("organiser_roles").select("id, user_id, role").eq("organiser", code),
  ]);
  const admin = createSupabaseAdmin();
  const { data: people } = user.isMaster
    ? await admin.from("profiles").select("id, full_name, email").order("full_name")
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] };
  const { data: holders } = (roles ?? []).length
    ? await admin.from("profiles").select("id, full_name, email").in("id", (roles ?? []).map((r) => r.user_id))
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] };
  const nameOf = (id: string) => {
    const p = (holders ?? []).find((x) => x.id === id);
    return p?.full_name || p?.email || "?";
  };
  const orgSponsors = (sponsors ?? []).filter((s) => !s.competition_id);

  return (
    <>
      <PageTitle back={user.isMaster ? "/organizator" : undefined} sub={org.published ? "Pagina publică este vizibilă" : "Pagina publică este ascunsă"}>
        {org.name}
      </PageTitle>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          {org.published ? (
            <>
              Pagina publică:{" "}
              <Link href={`/c/${org.slug}`} className="font-semibold text-brand-700 underline">
                /c/{org.slug}
              </Link>
            </>
          ) : (
            <>Pagina publică /c/{org.slug} nu apare pe site până o publicați.</>
          )}
          {org.region && <Badge>{org.region}</Badge>}
        </div>
        <ActionForm action={setOrganiserPublished} className="">
          <input type="hidden" name="organiser" value={code} />
          <input type="hidden" name="published" value={org.published ? "0" : "1"} />
          <SubmitButton variant={org.published ? "secondary" : "primary"} full={false}>
            {org.published ? "Ascunde pagina" : "Publică pagina"}
          </SubmitButton>
        </ActionForm>
      </Card>

      <section>
        <SectionTitle>Competiții</SectionTitle>
        {(comps ?? []).length === 0 ? (
          <Empty>Nicio competiție încă. Creați prima mai jos.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-subtle bg-surface">
            {(comps ?? []).map((c) => (
              <li key={c.id}>
                <Link href={`/organizator/${code}/${c.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block font-semibold text-navy">{c.name}</span>
                    <span className="text-xs text-slate-500">Sezonul {c.season}</span>
                  </span>
                  <Badge tone={c.status === "published" ? "green" : c.status === "finished" ? "gray" : "amber"}>
                    {c.status === "draft" ? "ciornă" : c.status === "published" ? "publicată" : "încheiată"}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <details className="mt-3 rounded-xl border border-subtle bg-surface px-4 py-2">
          <summary className="cursor-pointer text-sm font-semibold text-brand-700">+ Competiție nouă</summary>
          <ActionForm action={createCompetition} className="mt-3 grid gap-3 pb-2 sm:grid-cols-2">
            <input type="hidden" name="organiser" value={code} />
            <Field label="Numele competiției">
              <input name="name" required minLength={2} placeholder="ex. Liga Amator Masculin" className={inputClass} />
            </Field>
            <Field label="Sezonul">
              <input name="season" defaultValue="2026-2027" className={inputClass} />
            </Field>
            <Field label="Categoria (opțional)" hint="ex. Seniori masculin, Old boys 35+. Gol = numele competiției">
              <input name="category" className={inputClass} />
            </Field>
            <div className="flex items-end">
              <SubmitButton>Creează competiția</SubmitButton>
            </div>
            <p className="text-xs text-slate-500 sm:col-span-2">
              Competiția pornește ca ciornă (nu apare pe site): adăugați echipele, formatul și programul, apoi publicați-o.
            </p>
          </ActionForm>
        </details>
      </section>

      <section>
        <SectionTitle>Prezentare</SectionTitle>
        <Card>
          <ActionForm action={updateOrganiser} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="organiser" value={code} />
            <Field label="Numele afișat">
              <input name="name" required defaultValue={org.name} className={inputClass} />
            </Field>
            <Field label="Site sau pagină Facebook" hint="Începe cu https://">
              <input name="website" type="url" defaultValue={org.website ?? ""} placeholder="https://" className={inputClass} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Despre (apare pe pagina publică)">
                <textarea name="about" rows={3} maxLength={2000} defaultValue={org.about ?? ""} className={inputClass} />
              </Field>
            </div>
            <Field label="Culoarea proprie" hint="Folosită pe paginile campionatului">
              <input name="accent" type="color" defaultValue={org.accent ?? "#FF5E1A"} className="h-11 w-24 rounded-lg border border-subtle" />
            </Field>
            <div className="flex items-end">
              <SubmitButton>Salvează</SubmitButton>
            </div>
          </ActionForm>
        </Card>

        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_2fr]">
          <Card>
            <h3 className="mb-2 text-sm font-bold text-navy">Logo</h3>
            <BrandImageEditor
              action={uploadBrandImage}
              removeAction={removeBrandImage}
              fields={{ organiser: code, slot: "logo" }}
              currentUrl={brandAssetUrl(org.logo_path)}
              maxW={512}
              maxH={512}
              hint="PNG cu fundal transparent, pătrat. Îl micșorăm automat."
            />
          </Card>
          <Card>
            <h3 className="mb-2 text-sm font-bold text-navy">Banner</h3>
            <BrandImageEditor
              action={uploadBrandImage}
              removeAction={removeBrandImage}
              fields={{ organiser: code, slot: "banner" }}
              currentUrl={brandAssetUrl(org.banner_path)}
              maxW={1600}
              maxH={400}
              wide
              hint="Imagine lată, ideal 1600×400. Apare sus pe paginile campionatului."
            />
          </Card>
        </div>
      </section>

      <section>
        <SectionTitle>Sponsori</SectionTitle>
        <Card className="space-y-4">
          {orgSponsors.length === 0 ? (
            <p className="text-sm text-slate-500">Niciun sponsor. Apar pe toate paginile organizatorului.</p>
          ) : (
            <ul className="flex flex-wrap gap-3">
              {orgSponsors.map((s) => (
                <li key={s.id} className="flex items-center gap-2 rounded-xl border border-subtle p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={brandAssetUrl(s.logo_path)!} alt={s.name} className="h-10 w-20 object-contain" />
                  <span className="text-sm">{s.name}</span>
                  <ActionForm action={removeSponsor} className="" confirm={`Ștergeți sponsorul ${s.name}?`}>
                    <input type="hidden" name="id" value={s.id} />
                    <button type="submit" className="text-xs font-semibold text-red-700 hover:underline">
                      Șterge
                    </button>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
          <details className="rounded-lg border border-subtle px-3 py-2">
            <summary className="cursor-pointer text-sm font-semibold text-brand-700">+ Adaugă sponsor</summary>
            <div className="mt-3">
              <BrandImageEditor
                action={addSponsor}
                fields={{ organiser: code }}
                currentUrl={null}
                maxW={400}
                maxH={200}
                hint="Logo-ul sponsorului, cel mai bine PNG cu fundal transparent."
                submitLabel="Adaugă sponsorul"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Numele sponsorului">
                    <input name="name" required className={inputClass} />
                  </Field>
                  <Field label="Link (opțional)" hint="Începe cu https://">
                    <input name="url" type="url" placeholder="https://" className={inputClass} />
                  </Field>
                </div>
              </BrandImageEditor>
            </div>
          </details>
        </Card>
      </section>

      <section>
        <SectionTitle>Săli</SectionTitle>
        <Card>
          <p className="mb-3 text-sm text-slate-600">
            Sălile apar în lista de alegere la program. Dacă sala există deja în FiveCourt, nu o mai adăugați.
          </p>
          <ActionForm action={addGym} className="grid gap-3 sm:grid-cols-3" resetOnSuccess>
            <input type="hidden" name="organiser" value={code} />
            <Field label="Sala">
              <input name="name" required placeholder="ex. Sala Sporturilor" className={inputClass} />
            </Field>
            <Field label="Orașul">
              <input name="city" required placeholder="ex. Târgu Mureș" className={inputClass} />
            </Field>
            <Field label="Adresa (opțional)">
              <input name="address" className={inputClass} />
            </Field>
            <div>
              <SubmitButton variant="secondary">Adaugă sala</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </section>

      <section>
        <SectionTitle>Administratori</SectionTitle>
        <Card className="space-y-3">
          {(roles ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">Nimeni încă, în afară de proprietarul platformei.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {(roles ?? []).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                  <span>
                    <strong>{nameOf(r.user_id)}</strong> · {ORG_ROLE_LABEL[r.role]}
                  </span>
                  {user.isMaster && (
                    <ActionForm action={revokeRole} className="" confirm={`Retrageți rolul pentru ${nameOf(r.user_id)}?`}>
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton variant="secondary" full={false}>
                        Retrage
                      </SubmitButton>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          )}
          {user.isMaster && (
            <ActionForm action={grantRole} className="grid gap-3 sm:grid-cols-[2fr_1fr_auto]" resetOnSuccess>
              <input type="hidden" name="organiser" value={code} />
              <Field label="Persoana" hint="Trebuie să aibă deja cont (invitați-o din Utilizatori)">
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
                <select name="role" defaultValue="organiser_admin" className={inputClass}>
                  <option value="organiser_admin">{ORG_ROLE_LABEL.organiser_admin}</option>
                  <option value="competition_manager">{ORG_ROLE_LABEL.competition_manager}</option>
                </select>
              </Field>
              <div className="flex items-end">
                <SubmitButton full={false}>Acordă</SubmitButton>
              </div>
            </ActionForm>
          )}
          <p className="text-xs text-slate-500">
            Administratorii unui organizator propriu gestionează doar campionatele lui: nu au drepturi în SR5, SR6 sau la
            campionatul național.
          </p>
        </Card>
      </section>

      {user.isMaster && (comps ?? []).length === 0 && (
        <section>
          <ActionForm action={deleteOrganiser} className="" confirm={`Ștergeți organizatorul ${org.name}?`}>
            <input type="hidden" name="organiser" value={code} />
            <SubmitButton variant="danger" full={false}>
              Șterge organizatorul
            </SubmitButton>
          </ActionForm>
        </section>
      )}
    </>
  );
}
