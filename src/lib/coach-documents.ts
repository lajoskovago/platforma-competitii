import "server-only";
import type { Tone } from "@/lib/format";
import { formatDay } from "@/lib/players";
import { createSupabaseServer } from "@/lib/supabase/server";

export type CoachDocKind = "licence" | "card";
export const COACH_DOC_LABEL: Record<CoachDocKind, string> = {
  licence: "Licență de antrenor",
  card: "Carnet de antrenor",
};
export const MAX_DOC_FILES = 4;

export type CoachDocFile = { id: string; mime: string; size: number; uploaded_at: string };
export type CoachDocs = {
  licence: { number: string | null; valid_until: string | null; files: CoachDocFile[] };
  card: { files: CoachDocFile[] };
};

/** The documents of these coaches the current user may see (RLS decides). */
export async function loadCoachDocuments(userIds: string[]): Promise<Map<string, CoachDocs>> {
  const out = new Map<string, CoachDocs>();
  if (!userIds.length) return out;
  const supabase = await createSupabaseServer();
  const [{ data: docs }, { data: files }] = await Promise.all([
    supabase.from("coach_documents").select("user_id, kind, number, valid_until").in("user_id", userIds),
    supabase
      .from("coach_document_files")
      .select("id, user_id, kind, mime, size, uploaded_at")
      .in("user_id", userIds)
      .order("uploaded_at"),
  ]);
  for (const id of userIds) out.set(id, { licence: { number: null, valid_until: null, files: [] }, card: { files: [] } });
  for (const d of docs ?? []) {
    if (d.kind === "licence") Object.assign(out.get(d.user_id)!.licence, { number: d.number, valid_until: d.valid_until });
  }
  for (const f of files ?? []) out.get(f.user_id)?.[f.kind as CoachDocKind].files.push(f);
  return out;
}

/** Coach licence: files uploaded and a season visa; missing or expired = warning only. */
export function coachLicenceStatus(d: CoachDocs["licence"], on: Date = new Date()): { tone: Tone; label: string } {
  if (!d.files.length) return { tone: "amber", label: "Licență de antrenor neîncărcată" };
  if (!d.valid_until) return { tone: "amber", label: "Licență fără dată de valabilitate" };
  if (d.valid_until < on.toISOString().slice(0, 10)) return { tone: "red", label: `Licența a expirat (${formatDay(d.valid_until)})` };
  return { tone: "green", label: `Licență valabilă până la ${formatDay(d.valid_until)}` };
}

export const docFileUrl = (userId: string, fileId: string) => `/antrenori/${userId}/documente/${fileId}`;
