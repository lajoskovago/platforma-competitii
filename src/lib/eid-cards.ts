import "server-only";
import type { EidCardView } from "@/components/eid-cards";
import { refreshEid, type EidCard } from "@/lib/frb-eid";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/** The FRB eID cards of a list (access checked by the caller), read fresh from FRB eID. */
export async function loadEidCards(
  rows: { player_id: string; jersey_number: string; is_captain: boolean }[],
  force: boolean,
): Promise<EidCardView[]> {
  if (!rows.length) return [];
  const { data: players } = await createSupabaseAdmin()
    .from("players")
    .select("id, first_name, last_name, frb_eid_url, frb_eid, frb_eid_checked_at, frb_licence, medical_valid_until, frb_licence_file")
    .in(
      "id",
      rows.map((r) => r.player_id),
    );
  const results = await refreshEid(players ?? [], force);
  return [...rows]
    .sort((a, b) => Number(a.jersey_number) - Number(b.jersey_number))
    .map((r) => {
      const p = players?.find((x) => x.id === r.player_id);
      const res = results.get(r.player_id);
      return {
        playerId: r.player_id,
        nr: r.jersey_number,
        name: p ? `${p.last_name} ${p.first_name}` : "—",
        captain: r.is_captain,
        url: p?.frb_eid_url ?? null,
        hasDocument: !!p?.frb_licence_file,
        checkedAt: res?.checkedAt ?? null,
        error: res?.error ?? null,
        card: (res?.card as EidCard | null) ?? null,
        nameMismatch: !!p && !!res?.card?.name && !sameName(`${p.last_name} ${p.first_name}`, res.card.name),
      };
    });
}

/** Same person: every word of the shorter name appears in the other (any order, no diacritics). */
function sameName(a: string, b: string) {
  const words = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 1);
  const x = words(a);
  const y = words(b);
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length > 0 && short.every((w) => long.includes(w));
}
