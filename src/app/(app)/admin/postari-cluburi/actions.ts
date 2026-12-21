"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { str, type ActionState } from "@/lib/action-state";
import { canEditNews, requireUser } from "@/lib/auth";
import { CLUB_MEDIA } from "@/lib/club-media";
import { slugify } from "@/lib/public-site";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { publicDataChanged } from "@/lib/supabase/public";

/** The post, if this user may moderate it: the owner, or admins of the club's region. */
async function moderated(fd: FormData) {
  const user = await requireUser();
  const admin = createSupabaseAdmin();
  const { data: post } = await admin
    .from("club_posts")
    .select("id, title, body, image_path, team_id, club:clubs(id, name, slug, region)")
    .eq("id", str(fd, "post_id"))
    .maybeSingle();
  if (!post?.club) return null;
  const region = post.club.region;
  const ok = user.isMaster || (region != null && user.adminRegions.includes(region));
  return ok ? { user, post } : null;
}

export async function hideClubPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const m = await moderated(fd);
  if (!m) return { error: "Nu puteți modera această postare." };
  const { error } = await createSupabaseAdmin()
    .from("club_posts")
    .update({ hidden_at: new Date().toISOString(), hidden_by: m.user.id, hidden_reason: str(fd, "reason").slice(0, 300) || null })
    .eq("id", m.post.id);
  if (error) return { error: "Nu s-a putut ascunde." };
  publicDataChanged();
  refresh();
  return { ok: "Postarea este ascunsă. Clubul vede motivul în pagina lui." };
}

export async function unhideClubPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const m = await moderated(fd);
  if (!m) return { error: "Nu puteți modera această postare." };
  await createSupabaseAdmin().from("club_posts").update({ hidden_at: null, hidden_by: null, hidden_reason: null, report_count: 0 }).eq("id", m.post.id);
  publicDataChanged();
  refresh();
  return { ok: "Postarea apare din nou." };
}

/** Copies a club post into a draft of the main news (with its picture), to edit and publish there. */
export async function promoteClubPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const m = await moderated(fd);
  if (!m || !canEditNews(m.user)) return { error: "Nu puteți publica știri." };
  const { post, user } = m;
  const admin = createSupabaseAdmin();

  let imagePath: string | null = null;
  if (post.image_path) {
    const { data: blob } = await admin.storage.from(CLUB_MEDIA).download(post.image_path);
    if (blob) {
      const ext = post.image_path.split(".").pop() ?? "webp";
      const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
      const { error } = await admin.storage.from("news").upload(path, blob, { contentType: blob.type || "image/webp" });
      if (!error) imagePath = path;
    }
  }
  const base = slugify(post.title);
  const { data: taken } = await admin.from("news").select("slug").like("slug", `${base}%`);
  const used = new Set((taken ?? []).map((n) => n.slug));
  let slug = base;
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;

  const { data: news, error } = await admin
    .from("news")
    .insert({
      slug,
      title: post.title,
      summary: post.body ? post.body.replace(/\s+/g, " ").slice(0, 200) : null,
      body: `${post.body || post.title}\n\nSursa: ${post.club!.name}`,
      image_path: imagePath,
      published: false,
      published_at: new Date().toISOString(),
      created_by: user.id,
      organiser: post.club!.region,
      team_ids: post.team_id ? [post.team_id] : [],
    })
    .select("id")
    .single();
  if (error || !news) return { error: "Ciorna nu a putut fi creată." };
  redirect(`/admin/stiri/${news.id}`);
}
