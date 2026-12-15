import type { Metadata } from "next";
import { APP_NAME } from "@/lib/brand";
import { createSupabasePublic } from "@/lib/supabase/public";
import { FollowPicker } from "./follow-picker";

export const metadata: Metadata = { title: `Echipele urmărite – ${APP_NAME}` };

/** Choose the teams this device follows (push notifications, no account). */
export default async function FollowPage() {
  const { data } = await createSupabasePublic()
    .from("public_teams")
    .select("team_id, team_name, club_name, club_city, category_code, category_name, category_scope, category_sort")
    .order("category_sort")
    .order("team_name")
    .limit(2000);
  return (
    <>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">
        ⭐ Echipele mele
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        Urmăriți echipele copiilor dvs. și primiți notificări pe telefon: cu o zi înainte de meci, când începe meciul, scorul final
        și orice schimbare de oră sau sală. Nu e nevoie de cont.
      </p>
      <FollowPicker teams={data ?? []} />
    </>
  );
}
