"use server";

import { redirect } from "next/navigation";
import { publicDataChanged } from "@/lib/supabase/public";
import { requireNewsEditor } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { bucharestToISO, isoToBucharest } from "@/lib/format";
import { slugify } from "@/lib/public-site";
import { notifyFansNews } from "@/lib/fan-push";
import { parseTags } from "@/lib/news-tags";
import { createSupabaseServer } from "@/lib/supabase/server";

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_IMAGE = 5 * 1024 * 1024;

/** A slug not used by another news item: "titlu", then "titlu-2", "titlu-3"… */
async function freeSlug(supabase: Awaited<ReturnType<typeof createSupabaseServer>>, title: string, exceptId?: string) {
  const base = slugify(title);
  const { data } = await supabase.from("news").select("id, slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).filter((n) => n.id !== exceptId).map((n) => n.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

/** Creates or updates a news item (with its optional image). */
export async function saveNews(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireNewsEditor();
  const supabase = await createSupabaseServer();
  const id = str(fd, "id");
  const title = str(fd, "title");
  if (!title) return { error: "Completați titlul." };
  const body = str(fd, "body");
  if (!body) return { error: "Completați textul știrii." };

  const date = str(fd, "date");
  const today = isoToBucharest(new Date().toISOString()).date;
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Data publicării nu este validă." };
  // today (or empty) = now; another day = that morning (a future day publishes it then)
  const publishedAt = !date || date === today ? new Date().toISOString() : bucharestToISO(date, "08:00");

  const { data: old } = id
    ? await supabase.from("news").select("id, image_path, published_at").eq("id", id).maybeSingle()
    : { data: null };
  if (id && !old) return { error: "Știrea nu a fost găsită." };

  // image: a new file replaces the old one; "remove" deletes it
  let imagePath = old?.image_path ?? null;
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    const ext = IMAGE_TYPES[file.type];
    if (!ext) return { error: "Imaginea trebuie să fie JPG, PNG sau WebP." };
    if (file.size > MAX_IMAGE) return { error: "Imaginea are peste 5 MB. Alegeți una mai mică." };
    const path = `${today.slice(0, 4)}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("news").upload(path, file, { contentType: file.type });
    if (error) return { error: `Imaginea nu a putut fi încărcată: ${error.message}` };
    imagePath = path;
  } else if (fd.get("remove_image") === "on") {
    imagePath = null;
  }

  const { data: tagRows } = await supabase.rpc("news_tag_counts");
  const isUuid = (v: FormDataEntryValue) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
  const organiser = str(fd, "organiser");

  const row = {
    title,
    tags: parseTags(str(fd, "tags"), (tagRows ?? []).map((t) => t.tag)),
    organiser: ["SR5", "SR6", "NAT"].includes(organiser) ? organiser : null,
    category_ids: [...new Set(fd.getAll("category_ids").filter(isUuid))] as string[],
    team_ids: [...new Set(fd.getAll("team_ids").filter(isUuid))] as string[],
    summary: str(fd, "summary") || null,
    body,
    image_path: imagePath,
    published: fd.get("published") === "on",
    // keep the original moment when the date was not changed
    published_at: old && isoToBucharest(old.published_at).date === date ? old.published_at : publishedAt,
    updated_at: new Date().toISOString(),
  };

  let savedId = id;
  if (id) {
    const { error } = await supabase.from("news").update(row).eq("id", id);
    if (error) return dbError(error);
  } else {
    const slug = await freeSlug(supabase, title);
    const { data, error } = await supabase.from("news").insert({ ...row, slug, created_by: me.id }).select("id").single();
    if (error) return dbError(error);
    savedId = data.id;
  }
  // followers of linked teams: now if it is published today; scheduled ones from the hourly job
  if (row.published && row.team_ids.length) await notifyFansNews([savedId]);
  if (old?.image_path && old.image_path !== imagePath) {
    await supabase.storage.from("news").remove([old.image_path]);
  }
  publicDataChanged();
  redirect("/admin/stiri");
}

export async function deleteNews(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireNewsEditor();
  const supabase = await createSupabaseServer();
  const { data: item } = await supabase.from("news").select("image_path").eq("id", str(fd, "id")).maybeSingle();
  const { error } = await supabase.from("news").delete().eq("id", str(fd, "id"));
  if (error) return dbError(error);
  if (item?.image_path) await supabase.storage.from("news").remove([item.image_path]);
  publicDataChanged();
  redirect("/admin/stiri");
}
