import { ActionForm, SubmitButton } from "@/components/action-form";
import { PhotoFileInput } from "@/components/photo-file-input";
import { Card, Field, inputClass } from "@/components/ui";
import { isoToBucharest } from "@/lib/format";
import { newsImageUrl, type News } from "@/lib/public-site";
import { createSupabaseServer } from "@/lib/supabase/server";
import { deleteNews, saveNews } from "./actions";

/** Form to write or edit a news item of the public site. */
export async function NewsForm({ item }: { item?: News }) {
  const supabase = await createSupabaseServer();
  const [{ data: organisers }, { data: categories }, { data: teams }, { data: tagRows }] = await Promise.all([
    supabase.from("organisers").select("code, name").order("kind", { ascending: false }).order("code"),
    supabase.from("categories").select("id, code, name, scope, sort_order").order("sort_order"),
    supabase.from("teams").select("id, name, category_id").order("name"),
    supabase.rpc("news_tag_counts"),
  ]);
  const tags = (tagRows ?? []).map((t) => t.tag);
  const regional = (categories ?? []).filter((c) => c.scope !== "national");
  const national = (categories ?? []).filter((c) => c.scope === "national");
  const chosenCats = new Set(item?.category_ids ?? []);
  const chosenTeams = new Set(item?.team_ids ?? []);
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
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-brand-700"
            />
          </Field>
          {image && (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- preview of the stored image */}
              <img src={image} alt="" className="h-16 w-28 rounded-lg object-cover" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="remove_image" className="h-5 w-5 accent-brand-600" />
                Șterge imaginea
              </label>
            </div>
          )}
          <fieldset className="space-y-3 rounded-xl border border-subtle p-3">
            <legend className="px-1 text-sm font-bold text-navy">Etichete și legături</legend>
            <Field label="Etichete" hint="Separate prin virgulă, ex. Turneul 2, Arbitri, Anunț. Alegeți din cele folosite deja când se potrivesc.">
              <input
                name="tags"
                list="news-tags"
                defaultValue={(item?.tags ?? []).join(", ")}
                placeholder="ex. Turneul 2, Anunț"
                className={inputClass}
              />
              <datalist id="news-tags">
                {tags.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </Field>
            {tags.length > 0 && (
              <p className="-mt-1 text-xs text-muted">Folosite deja: {tags.slice(0, 20).join(" · ")}</p>
            )}
            <Field label="Organizator">
              <select name="organiser" defaultValue={item?.organiser ?? ""} className={inputClass}>
                <option value="">— toate / general —</option>
                {(organisers ?? []).map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.name}
                  </option>
                ))}
              </select>
            </Field>
            <div>
              <p className="mb-1 text-sm font-medium text-slate-700">Campionate</p>
              <p className="mb-2 text-xs text-muted">Știrea apare și pe pagina campionatelor bifate.</p>
              {[regional, national].map((list, i) =>
                list.length ? (
                  <div key={i} className="mb-2 flex flex-wrap gap-1.5">
                    {list.map((c) => (
                      <label
                        key={c.id}
                        className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-subtle px-3 text-sm has-checked:border-navy has-checked:bg-navy has-checked:text-white"
                      >
                        <input type="checkbox" name="category_ids" value={c.id} defaultChecked={chosenCats.has(c.id)} className="sr-only" />
                        {c.scope === "national" ? c.name : c.code}
                      </label>
                    ))}
                  </div>
                ) : null,
              )}
            </div>
            <Field
              label="Echipe"
              hint="Știrea apare pe pagina echipelor alese, iar cei care le urmăresc primesc o notificare la publicare. Țineți apăsat Ctrl / ⌘ pentru mai multe."
            >
              <select name="team_ids" multiple defaultValue={[...chosenTeams]} size={8} className={inputClass + " h-auto"}>
                {(categories ?? []).map((c) => {
                  const list = (teams ?? []).filter((t) => t.category_id === c.id);
                  if (!list.length) return null;
                  return (
                    <optgroup key={c.id} label={c.scope === "national" ? c.name : c.code}>
                      {list.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </Field>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Data publicării" hint="O dată viitoare publică știrea în acea zi">
              <input name="date" type="date" defaultValue={date} className={inputClass} />
            </Field>
            <label className="flex min-h-11 items-center gap-3 self-end rounded-lg border border-slate-200 px-3 text-sm sm:mb-5">
              <input type="checkbox" name="published" defaultChecked={item?.published ?? true} className="h-5 w-5 accent-brand-600" />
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
