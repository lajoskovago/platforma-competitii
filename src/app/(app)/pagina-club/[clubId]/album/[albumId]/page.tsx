import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Card, Empty, PageTitle } from "@/components/ui";
import { clubAccess } from "@/lib/club-access";
import { CLUB_PHOTO_LIMIT, clubMediaUrl } from "@/lib/club-media";
import { formatDate } from "@/lib/format";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { deletePhoto } from "../../../actions";
import { PhotoUploader } from "../../../photo-uploader";

/** Add and remove the photos of one album. */
export default async function EditAlbum({ params }: PageProps<"/pagina-club/[clubId]/album/[albumId]">) {
  const { clubId, albumId } = await params;
  const a = await clubAccess(clubId);
  if (!a?.canEdit) notFound();
  const admin = createSupabaseAdmin();
  const [{ data: album }, { data: photos }, { count }] = await Promise.all([
    admin.from("club_albums").select("*").eq("id", albumId).eq("club_id", a.club.id).maybeSingle(),
    admin.from("club_photos").select("id, path").eq("album_id", albumId).order("created_at"),
    admin.from("club_photos").select("id", { count: "exact", head: true }).eq("club_id", a.club.id),
  ]);
  if (!album) notFound();
  const room = CLUB_PHOTO_LIMIT - (count ?? 0);

  return (
    <>
      <PageTitle back={`/pagina-club/${a.club.id}`} sub={album.taken_on ? formatDate(album.taken_on) : undefined}>
        {album.title}
      </PageTitle>
      <Card className="space-y-2">
        <PhotoUploader clubId={a.club.id} albumId={album.id} room={room} />
        <p className="text-xs text-slate-500">
          Mai încap {Math.max(0, room)} poze (clubul are {count ?? 0} din {CLUB_PHOTO_LIMIT}).
        </p>
      </Card>
      <div className="mt-4">
        {(photos ?? []).length === 0 ? (
          <Empty>Albumul nu are încă poze.</Empty>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {(photos ?? []).map((p) => (
              <div key={p.id} className="relative overflow-hidden rounded-xl bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={clubMediaUrl(p.path)!} alt="" className="aspect-square w-full object-cover" loading="lazy" />
                <ActionForm action={deletePhoto} className="absolute top-1.5 right-1.5" confirm="Ștergeți poza?">
                  <input type="hidden" name="club_id" value={a.club.id} />
                  <input type="hidden" name="photo_id" value={p.id} />
                  <button className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-red-700 shadow" aria-label="Șterge poza">
                    ✕
                  </button>
                </ActionForm>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
