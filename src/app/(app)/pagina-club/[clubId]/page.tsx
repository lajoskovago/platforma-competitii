import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { ImagePicker } from "@/components/image-picker";
import { clubLogoUrl } from "@/lib/public-site";
import { sportFonts } from "@/lib/sport-fonts";
import { DesignForm } from "../design-form";
import { ShareButtons } from "@/components/public/share-buttons";
import { Badge, Card, Empty, Field, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { clubAccess } from "@/lib/club-access";
import { CLUB_PHOTO_LIMIT, CLUB_PUSHES_PER_DAY, clubMediaUrl } from "@/lib/club-media";
import { formatDateTime } from "@/lib/format";
import { getNames } from "@/lib/queries";
import { siteOrigin } from "@/lib/site-url";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  addClubSponsor,
  createAlbum,
  createClubPost,
  deleteAlbum,
  removeClubCover,
  removeClubSponsor,
  updateClubPage,
  updateRecruitment,
  uploadClubCover,
  deleteClubPost,
} from "../actions";

/** Edit a club's public page. Coaches see only the posts part, for their own teams. */
export default async function ClubPageEditor({ params }: PageProps<"/pagina-club/[clubId]">) {
  const a = await clubAccess((await params).clubId);
  if (!a || (!a.canEdit && !a.postTeamIds.length)) notFound();
  const admin = createSupabaseAdmin();
  const [{ data: club }, { data: teams }, { data: posts }, { data: albums }, { data: photos }, { data: sponsors }] = await Promise.all([
    admin.from("clubs").select("*").eq("id", a.club.id).single(),
    admin.from("teams").select("id, name, category:categories(code, sort_order)").eq("club_id", a.club.id),
    admin.from("club_posts").select("*").eq("club_id", a.club.id).order("created_at", { ascending: false }).limit(50),
    admin.from("club_albums").select("*").eq("club_id", a.club.id).order("created_at", { ascending: false }),
    admin.from("club_photos").select("id, album_id, path").eq("club_id", a.club.id).order("created_at"),
    admin.from("club_sponsors").select("*").eq("club_id", a.club.id).order("position"),
  ]);
  if (!club) notFound();
  const names = await getNames([...new Set((posts ?? []).flatMap((p) => (p.created_by ? [p.created_by] : [])))]);
  const myTeams = (teams ?? [])
    .filter((t) => a.postTeamIds.includes(t.id))
    .sort((x, y) => (x.category?.sort_order ?? 0) - (y.category?.sort_order ?? 0) || x.name.localeCompare(y.name, "ro"));
  const teamName = new Map((teams ?? []).map((t) => [t.id, `${t.category?.code ?? ""} ${t.name}`.trim()]));
  const visiblePosts = (posts ?? []).filter((p) => a.canEdit || p.created_by === a.user.id || a.postTeamIds.includes(p.team_id ?? ""));
  const publicUrl = `${await siteOrigin()}/cluburi/${club.slug}`;
  const photoCount = photos?.length ?? 0;
  const hidden = <input type="hidden" name="club_id" value={club.id} />;

  return (
    <>
      <PageTitle back="/pagina-club" sub={a.canEdit ? "Pagina publică a clubului pe FiveCourt" : "Scrieți despre echipele dvs. pe pagina clubului"}>
        {club.name}
      </PageTitle>

      <Card className="space-y-3">
        <p className="text-sm">
          Pagina publică:{" "}
          <Link href={`/cluburi/${club.slug}`} target="_blank" className="font-semibold break-all text-brand-700 underline">
            {publicUrl.replace(/^https?:\/\//, "")}
          </Link>
        </p>
        <ShareButtons url={publicUrl} title={club.name} text={`${club.name} pe FiveCourt: noutăți, meciuri, rezultate și poze.`} />
      </Card>

      <SectionTitle>Postare nouă</SectionTitle>
      <Card>
        <ActionForm action={createClubPost} resetOnSuccess>
          {hidden}
          <Field label="Despre echipa" hint={a.canEdit ? "Opțional. Urmăritorii echipei primesc și ei notificarea." : undefined}>
            <select name="team_id" required={!a.canEdit} defaultValue={a.canEdit ? "" : (myTeams[0]?.id ?? "")} className={inputClass}>
              {a.canEdit && <option value="">Tot clubul</option>}
              {myTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.category?.code} – {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Titlu">
            <input name="title" required minLength={3} maxLength={140} className={inputClass} placeholder="ex. U14 a câștigat turneul de la Arad" />
          </Field>
          <Field label="Text" hint="Liniile goale despart paragrafele; linkurile devin clicabile.">
            <textarea name="body" rows={6} maxLength={8000} className={inputClass} />
          </Field>
          <Field label="Poză (opțional)">
            <ImagePicker />
          </Field>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="notify" defaultChecked className="mt-1 h-4 w-4" />
            <span>
              Trimite o notificare celor care urmăresc clubul
              <span className="block text-xs text-slate-500">Cel mult {CLUB_PUSHES_PER_DAY} notificări pe zi pentru tot clubul.</span>
            </span>
          </label>
          <SubmitButton>Publică</SubmitButton>
        </ActionForm>
      </Card>

      <SectionTitle>Postări ({visiblePosts.length})</SectionTitle>
      {visiblePosts.length === 0 ? (
        <Empty>Nicio postare încă.</Empty>
      ) : (
        <Card className="divide-y divide-slate-100 p-0!">
          {visiblePosts.map((p) => {
            const mine = a.canEdit || p.created_by === a.user.id;
            return (
              <div key={p.id} className="flex items-start gap-3 px-4 py-3">
                {p.image_path && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={clubMediaUrl(p.image_path)!} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {p.title} {p.hidden_at && <Badge tone="red">Ascunsă de administrator</Badge>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(p.created_at)}
                    {p.team_id ? ` · ${teamName.get(p.team_id) ?? ""}` : " · Tot clubul"}
                    {p.created_by ? ` · ${names.get(p.created_by) ?? ""}` : ""}
                    {p.notified_at ? " · 🔔 notificare trimisă" : ""}
                  </p>
                  {p.hidden_reason && <p className="mt-1 text-xs text-red-700">Motiv: {p.hidden_reason}</p>}
                </div>
                {mine && (
                  <div className="flex shrink-0 items-center gap-1">
                    <Link href={`/pagina-club/${club.id}/postare/${p.id}`} className="rounded px-2 py-2 text-sm text-brand-700 hover:bg-slate-50">
                      Editează
                    </Link>
                    <ActionForm action={deleteClubPost} className="" confirm="Ștergeți postarea?">
                      {hidden}
                      <input type="hidden" name="post_id" value={p.id} />
                      <button className="min-h-9 rounded px-2 text-sm text-red-700 hover:bg-red-50">Șterge</button>
                    </ActionForm>
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      {a.canEdit && (
        <>
          <SectionTitle>Aspectul paginii</SectionTitle>
          <Card>
            <div className={sportFonts}>
            <DesignForm
              clubId={club.id}
              clubName={club.name}
              logoUrl={clubLogoUrl(club.logo_path)}
              primary={club.color_primary}
              accent={club.color_accent}
              sections={club.page_sections}
              style={club.page_style}
            />
            </div>
          </Card>

          <SectionTitle>Imagine de copertă</SectionTitle>
          <Card className="space-y-3">
            <ActionForm action={uploadClubCover} resetOnSuccess className="space-y-3">
              {hidden}
              <ImagePicker
                maxW={1600}
                maxH={600}
                required
                currentUrl={clubMediaUrl(club.cover_path)}
                previewClass="aspect-[8/3] w-full object-cover"
                hint="O poză lată (echipa, sala). O micșorăm automat."
              />
              <SubmitButton variant="secondary">Salvează coperta</SubmitButton>
            </ActionForm>
            {club.cover_path && (
              <ActionForm action={removeClubCover} className="" confirm="Ștergeți imaginea de copertă?">
                {hidden}
                <button className="text-xs font-semibold text-red-700 hover:underline">Șterge coperta</button>
              </ActionForm>
            )}
            <p className="text-xs text-slate-500">
              Logo-ul clubului se schimbă din <Link href="/club" className="underline">Clubul meu</Link>.
            </p>
          </Card>

          <SectionTitle>Despre club și contact</SectionTitle>
          <Card>
            <ActionForm action={updateClubPage}>
              {hidden}
              <Field label="Despre club" hint="Istoric, sala, valori, rezultate importante.">
                <textarea name="about" rows={5} maxLength={3000} defaultValue={club.about ?? ""} className={inputClass} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Anul înființării">
                  <input name="founded" type="number" min={1850} max={2100} defaultValue={club.founded ?? ""} className={inputClass} />
                </Field>
                <Field label="Site web">
                  <input name="website" defaultValue={club.website ?? ""} className={inputClass} placeholder="www.clubul-meu.ro" />
                </Field>
                <Field label="Facebook">
                  <input name="facebook" defaultValue={club.facebook ?? ""} className={inputClass} placeholder="facebook.com/clubul-meu" />
                </Field>
                <Field label="Instagram">
                  <input name="instagram" defaultValue={club.instagram ?? ""} className={inputClass} placeholder="instagram.com/clubul-meu" />
                </Field>
                <Field label="YouTube">
                  <input name="youtube" defaultValue={club.youtube ?? ""} className={inputClass} />
                </Field>
                <Field label="TikTok">
                  <input name="tiktok" defaultValue={club.tiktok ?? ""} className={inputClass} placeholder="tiktok.com/@clubul-meu" />
                </Field>
                <Field label="Email public">
                  <input name="contact_email" type="email" defaultValue={club.contact_email ?? ""} className={inputClass} />
                </Field>
                <Field label="Telefon public">
                  <input name="contact_phone" type="tel" defaultValue={club.contact_phone ?? ""} className={inputClass} />
                </Field>
              </div>
              <p className="text-xs text-slate-500">Tot ce scrieți aici apare public pe pagina clubului.</p>
              <SubmitButton>Salvează</SubmitButton>
            </ActionForm>
          </Card>

          <SectionTitle>Vino la baschet (înscrieri)</SectionTitle>
          <Card>
            <ActionForm action={updateRecruitment}>
              {hidden}
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" name="recruit_on" defaultChecked={club.recruit_on} className="h-4 w-4" />
                Arată caseta „Vino la baschet” pe pagina clubului
              </label>
              <Field label="Ce oferiți" hint="Vârste, sala, zilele și orele antrenamentelor, prima ședință gratuită…">
                <textarea name="recruit_text" rows={4} maxLength={2000} defaultValue={club.recruit_text ?? ""} className={inputClass} />
              </Field>
              <Field label="Persoană de contact" hint="ex. Antrenor Ion Pop, 0722 000 000">
                <input name="recruit_contact" maxLength={300} defaultValue={club.recruit_contact ?? ""} className={inputClass} />
              </Field>
              <SubmitButton>Salvează</SubmitButton>
            </ActionForm>
          </Card>

          <SectionTitle>
            Galerie foto ({photoCount}/{CLUB_PHOTO_LIMIT} poze)
          </SectionTitle>
          <Card className="space-y-3">
            {(albums ?? []).length > 0 && (
              <div className="divide-y divide-slate-100">
                {(albums ?? []).map((al) => {
                  const inAlbum = (photos ?? []).filter((p) => p.album_id === al.id);
                  return (
                    <div key={al.id} className="flex items-center gap-3 py-2">
                      {inAlbum[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={clubMediaUrl(inAlbum[0].path)!} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-lg">📷</span>
                      )}
                      <Link href={`/pagina-club/${club.id}/album/${al.id}`} className="min-w-0 flex-1">
                        <span className="block font-semibold">{al.title}</span>
                        <span className="block text-xs text-slate-500">
                          {inAlbum.length} {inAlbum.length === 1 ? "poză" : "poze"}
                        </span>
                      </Link>
                      <ActionForm action={deleteAlbum} className="" confirm={`Ștergeți albumul „${al.title}” cu toate pozele?`}>
                        {hidden}
                        <input type="hidden" name="album_id" value={al.id} />
                        <button className="min-h-9 rounded px-2 text-sm text-red-700 hover:bg-red-50">Șterge</button>
                      </ActionForm>
                    </div>
                  );
                })}
              </div>
            )}
            <ActionForm action={createAlbum} resetOnSuccess className="flex flex-wrap items-end gap-2">
              {hidden}
              <label className="min-w-48 flex-1">
                <span className="mb-1 block text-sm font-medium text-slate-700">Album nou</span>
                <input name="title" required maxLength={120} className={inputClass} placeholder="ex. Turneul U12, Oradea" />
              </label>
              <label>
                <span className="mb-1 block text-sm font-medium text-slate-700">Data</span>
                <input name="taken_on" type="date" className={inputClass} />
              </label>
              <SubmitButton variant="secondary" full={false}>
                + Creează
              </SubmitButton>
            </ActionForm>
            <p className="text-xs text-slate-500">
              Pozele sunt micșorate automat. Un club poate păstra cel mult {CLUB_PHOTO_LIMIT} de poze; ștergeți albumele vechi ca să faceți loc.
            </p>
          </Card>

          <SectionTitle>Sponsori</SectionTitle>
          <Card className="space-y-3">
            {(sponsors ?? []).length > 0 && (
              <div className="divide-y divide-slate-100">
                {(sponsors ?? []).map((sp) => (
                  <div key={sp.id} className="flex items-center gap-3 py-2">
                    <span className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white">
                      {sp.logo_path ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={clubMediaUrl(sp.logo_path)!} alt="" className="h-full w-full object-contain p-0.5" />
                      ) : (
                        <span className="text-[10px] text-slate-400">fără logo</span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{sp.name}</span>
                      {sp.url && <span className="block truncate text-xs text-slate-500">{sp.url}</span>}
                    </span>
                    <ActionForm action={removeClubSponsor} className="" confirm={`Ștergeți sponsorul ${sp.name}?`}>
                      {hidden}
                      <input type="hidden" name="sponsor_id" value={sp.id} />
                      <button className="min-h-9 rounded px-2 text-sm text-red-700 hover:bg-red-50">Șterge</button>
                    </ActionForm>
                  </div>
                ))}
              </div>
            )}
            <ActionForm action={addClubSponsor} resetOnSuccess>
              {hidden}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nume">
                  <input name="name" required maxLength={120} className={inputClass} />
                </Field>
                <Field label="Link (opțional)">
                  <input name="url" maxLength={300} className={inputClass} placeholder="www.sponsor.ro" />
                </Field>
              </div>
              <Field label="Logo (opțional)">
                <ImagePicker maxW={400} maxH={200} previewClass="h-16 w-auto object-contain p-1" />
              </Field>
              <SubmitButton variant="secondary">+ Adaugă sponsorul</SubmitButton>
            </ActionForm>
          </Card>
        </>
      )}
    </>
  );
}
