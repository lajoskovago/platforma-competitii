import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { ImagePicker } from "@/components/image-picker";
import { Card, Field, PageTitle, inputClass } from "@/components/ui";
import { clubAccess } from "@/lib/club-access";
import { clubMediaUrl } from "@/lib/club-media";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { updateClubPost } from "../../../actions";

/** Edit one club post (editors any post, coaches their own). */
export default async function EditClubPost({ params }: PageProps<"/pagina-club/[clubId]/postare/[postId]">) {
  const { clubId, postId } = await params;
  const a = await clubAccess(clubId);
  if (!a) notFound();
  const admin = createSupabaseAdmin();
  const [{ data: post }, { data: teams }] = await Promise.all([
    admin.from("club_posts").select("*").eq("id", postId).eq("club_id", a.club.id).maybeSingle(),
    admin.from("teams").select("id, name, category:categories(code, sort_order)").eq("club_id", a.club.id),
  ]);
  if (!post || (!a.canEdit && post.created_by !== a.user.id)) notFound();
  const myTeams = (teams ?? [])
    .filter((t) => a.postTeamIds.includes(t.id))
    .sort((x, y) => (x.category?.sort_order ?? 0) - (y.category?.sort_order ?? 0) || x.name.localeCompare(y.name, "ro"));

  return (
    <>
      <PageTitle back={`/pagina-club/${a.club.id}`}>Editează postarea</PageTitle>
      <Card>
        <ActionForm action={updateClubPost}>
          <input type="hidden" name="club_id" value={a.club.id} />
          <input type="hidden" name="post_id" value={post.id} />
          <Field label="Despre echipa">
            <select name="team_id" required={!a.canEdit} defaultValue={post.team_id ?? ""} className={inputClass}>
              {a.canEdit && <option value="">Tot clubul</option>}
              {myTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.category?.code} – {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Titlu">
            <input name="title" required minLength={3} maxLength={140} defaultValue={post.title} className={inputClass} />
          </Field>
          <Field label="Text">
            <textarea name="body" rows={8} maxLength={8000} defaultValue={post.body} className={inputClass} />
          </Field>
          <Field label={post.image_path ? "Înlocuiește poza" : "Poză (opțional)"}>
            <ImagePicker currentUrl={clubMediaUrl(post.image_path)} previewClass="max-h-56 w-full object-contain" />
          </Field>
          {post.image_path && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="remove_image" className="h-4 w-4" /> Șterge poza
            </label>
          )}
          <SubmitButton>Salvează</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
