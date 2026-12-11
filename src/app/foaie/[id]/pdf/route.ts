import { getCurrentUser } from "@/lib/auth";
import { COMPETITION_LABEL, POSITION_LABEL, formatDate, isoToBucharest, type OfficialPosition } from "@/lib/format";
import { pdfResponse, slug } from "@/lib/pdf";
import { renderScoresheetPdf } from "@/lib/scoresheet-pdf";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * The scoresheet as a PDF laid out like the FIBA sheet. For the officials of the game,
 * the coaches and club managers of both teams, and admins (never public).
 */
export async function GET(_req: Request, ctx: RouteContext<"/foaie/[id]/pdf">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("Neautorizat", { status: 401 });
  const supabase = await createSupabaseServer();
  const { data: allowed } = await supabase.rpc("can_view_sheet", { p_sheet_id: id });
  if (!allowed) return new Response("Nu aveți acces la această foaie de joc", { status: 403 });

  // access checked above; read with full rights (licences of the other club's players, names of officials)
  const admin = createSupabaseAdmin();
  const [{ data: sheet }, { data: players }, { data: events }] = await Promise.all([
    admin.from("scoresheets").select("*").eq("id", id).single(),
    admin.from("sheet_players").select("*, player:players(licence)").eq("sheet_id", id),
    admin.from("sheet_events").select("*").eq("sheet_id", id).order("at"),
  ]);
  if (!sheet) return new Response("Foaia nu există", { status: 404 });

  let info = { competition: "Meci de test", category: "—", stage: "", date: "", time: "", place: "", gameLabel: "" };
  let officials: { label: string; name: string }[] = [];
  if (sheet.game_id) {
    const { data: g } = await admin
      .from("games")
      .select("starts_at, label, competition, group_id, category:categories(name), gym:gyms(name, city)")
      .eq("id", sheet.game_id)
      .single();
    if (g) {
      let stage = g.label ?? "";
      let category = g.category?.name ?? "";
      if (g.group_id) {
        const { data: ov } = await admin
          .from("group_overview")
          .select("group_name, tournament_name, category_name")
          .eq("group_id", g.group_id)
          .maybeSingle();
        if (ov) {
          stage = [ov.tournament_name, ov.group_name, g.label].filter(Boolean).join(" · ");
          category = ov.category_name ?? category;
        }
      }
      const { date, time } = isoToBucharest(g.starts_at);
      info = {
        competition: COMPETITION_LABEL[g.competition].long,
        category,
        stage,
        date: formatDate(date),
        time,
        place: g.gym ? `${g.gym.name}, ${g.gym.city}` : "",
        gameLabel: g.label ?? "",
      };
    }
  }
  // practice sheets and regions without nominations: names typed on the sheet; otherwise the nominations
  const { data: typed } = await admin.rpc("sheet_typed_officials", { p_sheet_id: id });
  if (typed) {
    const names = (sheet.official_names ?? {}) as Record<string, string>;
    officials = Object.entries(names)
      .filter(([role]) => role in POSITION_LABEL)
      .map(([role, name]) => ({ label: POSITION_LABEL[role as OfficialPosition], name }));
  } else if (sheet.game_id) {
    const { data: noms } = await admin
      .from("game_officials")
      .select("position, user_id, status")
      .eq("game_id", sheet.game_id)
      .neq("status", "rejected");
    const ids = (noms ?? []).map((n) => n.user_id);
    const { data: people } = ids.length ? await admin.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    officials = (noms ?? []).map((n) => ({
      label: POSITION_LABEL[n.position as OfficialPosition],
      name: people?.find((p) => p.id === n.user_id)?.full_name ?? "",
    }));
  }

  const { data: signatures } = await admin.from("sheet_signatures").select("role, name, image, signed_at").eq("sheet_id", id);
  const now = isoToBucharest(new Date().toISOString());
  const pdf = await renderScoresheetPdf({
    sheet,
    players: (players ?? []).map((p) => ({ ...p, licence: p.player?.licence ?? null })),
    events: events ?? [],
    info,
    officials,
    typedOfficials: !!typed,
    signatures: signatures ?? [],
    generatedAt: `${formatDate(now.date)} ${now.time}`,
  });
  const name = `foaie-de-joc-${slug(sheet.home_name)}-${slug(sheet.away_name)}${info.date ? `-${slug(info.date)}` : ""}.pdf`;
  return pdfResponse(pdf, name);
}
