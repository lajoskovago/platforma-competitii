import { ActionForm, SubmitButton } from "@/components/action-form";
import { PhotoFileInput } from "@/components/photo-file-input";
import { Card, Field, inputClass } from "@/components/ui";
import { isoToBucharest } from "@/lib/format";
import { newsImageUrl, type News } from "@/lib/public-site";
import { deleteNews, saveNews } from "./actions";

/** Form to write or edit a news item of the public site. */
export function NewsForm({ item }: { item?: News }) {
  const image = newsImageUrl(item?.image_path);
  const date = isoToBucharest(item?.published_at ?? new Date().toISOString()).date;
  return (
    <>
      <Card>
        <ActionForm action={saveNews}>
          {item && <input type="hidden" name="id" value={item.id} />}
          <Field label="Titlu">
            <input name="title" required defaultValue={item?.title} className={inputClass} />
          </Field>
          <Field label="Rezumat (opțional)" hint="1–2 propoziții, apar pe cardul știrii">
            <textarea name="summary" rows={2} defaultValue={item?.summary ?? ""} className={inputClass} />
          </Field>
          <Field label="Textul știrii" hint="Un rând liber între paragrafe. Linkurile (https://…) devin clicabile.">
            <textarea name="body" required rows={12} defaultValue={item?.body} className={inputClass} />
          </Field>
          <Field label="Imagine (opțional)" hint="JPG, PNG sau WebP; se micșorează automat. Ideal în format lat (16:9)">
            <PhotoFileInput
              name="image"
              accept="image/jpeg,image/png,image/webp"
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-2 file:font-semibold file:text-orange-700"
            />
          </Field>
          {image && (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- preview of the stored image */}
              <img src={image} alt="" className="h-16 w-28 rounded-lg object-cover" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="remove_image" className="h-5 w-5 accent-orange-600" />
                Șterge imaginea
              </label>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Data publicării" hint="O dată viitoare publică știrea în acea zi">
              <input name="date" type="date" defaultValue={date} className={inputClass} />
            </Field>
            <label className="flex min-h-11 items-center gap-3 self-end rounded-lg border border-slate-200 px-3 text-sm sm:mb-5">
              <input type="checkbox" name="published" defaultChecked={item?.published ?? true} className="h-5 w-5 accent-orange-600" />
              Publicată pe site
            </label>
          </div>
          <SubmitButton>{item ? "Salvează știrea" : "Publică știrea"}</SubmitButton>
        </ActionForm>
      </Card>
      {item && (
        <ActionForm action={deleteNews} className="mt-4" confirm={`Ștergeți știrea „${item.title}”?`}>
          <input type="hidden" name="id" value={item.id} />
          <SubmitButton variant="danger">Șterge știrea</SubmitButton>
        </ActionForm>
      )}
    </>
  );
}
