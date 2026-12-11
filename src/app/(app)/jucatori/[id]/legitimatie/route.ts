import { getCurrentUser } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * A player's FRB licence document, opened in the browser. For the club's coaches / managers,
 * admins, and the referees / table officials of a game the player is listed for.
 */
export async function GET(_req: Request, ctx: RouteContext<"/jucatori/[id]/legitimatie">) {
  const { id } = await ctx.params;
  if (!(await getCurrentUser())) return new Response("Neautorizat", { status: 401 });
  const supabase = await createSupabaseServer();
  const { data: allowed } = await supabase.rpc("can_view_player_licence", { p_player_id: id });
  if (!allowed) return new Response("Nu aveți acces la legitimația acestui jucător", { status: 403 });

  // access checked above; officials may not read the player row of another region's club
  const admin = createSupabaseAdmin();
  const { data: p } = await admin.from("players").select("first_name, last_name, frb_licence_file").eq("id", id).maybeSingle();
  if (!p?.frb_licence_file) return new Response("Legitimația nu a fost încărcată", { status: 404 });
  const { data: file, error } = await admin.storage.from("player-licences").download(p.frb_licence_file);
  if (error || !file) return new Response("Fișierul nu a putut fi citit", { status: 500 });

  const ext = p.frb_licence_file.split(".").pop();
  const name = `legitimatie-${p.last_name}-${p.first_name}.${ext}`.normalize("NFD").replace(/[^\w.-]+/g, "-");
  return new Response(file, {
    headers: {
      "Content-Type": file.type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
