import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Remote } from "./remote";

export const metadata: Metadata = { title: "Arena · telecomandă", robots: { index: false } };

/** The host's phone: controls the arena screen. */
export default async function ArenaRemotePage({ params }: PageProps<"/arena/telecomanda/[id]">) {
  await requireUser();
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const { data: s } = await supabase.from("arena_sessions").select("id").eq("id", id).maybeSingle();
  if (!s) notFound();
  return <Remote sessionId={s.id} />;
}
