import { cache } from "react";
import { createSupabasePublic } from "@/lib/supabase/public";

/** One club's public page data, by slug (one cached read per request). */
export const getClub = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const { data } = await createSupabasePublic().from("public_clubs").select("*").eq("slug", slug).maybeSingle();
  return data?.id ? { ...data, id: data.id } : null;
});

export type PublicClub = NonNullable<Awaited<ReturnType<typeof getClub>>>;
