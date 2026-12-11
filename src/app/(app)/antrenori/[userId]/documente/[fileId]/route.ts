import { getCurrentUser } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * One file of a coach's documents (licence / carnet), opened in the browser. For the coach,
 * admins, the managers of the coach's clubs and the officials of the coach's teams' games.
 */
export async function GET(_req: Request, ctx: RouteContext<"/antrenori/[userId]/documente/[fileId]">) {
  const { userId, fileId } = await ctx.params;
  if (!(await getCurrentUser())) return new Response("Neautorizat", { status: 401 });
  const supabase = await createSupabaseServer();
  const { data: allowed } = await supabase.rpc("can_view_coach_documents", { p_user_id: userId });
  if (!allowed) return new Response("Nu aveți acces la documentele acestui antrenor", { status: 403 });

  const admin = createSupabaseAdmin();
  const { data: f } = await admin
    .from("coach_document_files")
    .select("path, mime, kind")
    .eq("id", fileId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!f) return new Response("Fișierul nu există", { status: 404 });
  const { data: file, error } = await admin.storage.from("coach-documents").download(f.path);
  if (error || !file) return new Response("Fișierul nu a putut fi citit", { status: 500 });
  const name = `${f.kind === "licence" ? "licenta" : "carnet"}-antrenor.${f.path.split(".").pop()}`;
  return new Response(file, {
    headers: {
      "Content-Type": f.mime,
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
