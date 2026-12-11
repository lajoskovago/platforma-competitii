"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { MAX_DOC_FILES, type CoachDocKind } from "@/lib/coach-documents";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

const TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 5 * 1024 * 1024;
const kindOf = (fd: FormData): CoachDocKind | null => {
  const k = str(fd, "kind");
  return k === "licence" || k === "card" ? k : null;
};

/** Licence number and season visa date of the logged-in coach. */
export async function saveCoachLicence(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const number = str(fd, "number");
  const validUntil = str(fd, "valid_until");
  if (number.length > 30) return { error: "Numărul licenței este prea lung." };
  if (validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return { error: "Data de valabilitate nu este validă." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("coach_documents").upsert({
    user_id: user.id,
    kind: "licence",
    number: number || null,
    valid_until: validUntil || null,
    updated_at: new Date().toISOString(),
  });
  if (error) return dbError(error);
  refresh();
  return { ok: "Datele licenței au fost salvate." };
}

/** Adds one file (front, back, PDF) to the logged-in coach's licence or carnet; at most 4 per document. */
export async function addCoachDocumentFile(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const kind = kindOf(fd);
  if (!kind) return { error: "Document necunoscut." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Alegeți un fișier." };
  if (!TYPES[file.type]) return { error: "Documentul trebuie să fie PDF sau imagine (JPG, PNG, WebP)." };
  if (file.size > MAX) return { error: "Fișierul are peste 5 MB. Alegeți unul mai mic (sau o poză mai mică)." };

  const admin = createSupabaseAdmin();
  const { count } = await admin
    .from("coach_document_files")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("kind", kind);
  if ((count ?? 0) >= MAX_DOC_FILES) return { error: `Cel mult ${MAX_DOC_FILES} fișiere. Ștergeți întâi unul.` };

  const supabase = await createSupabaseServer();
  const { error: dErr } = await supabase
    .from("coach_documents")
    .upsert({ user_id: user.id, kind, updated_at: new Date().toISOString() }, { onConflict: "user_id,kind", ignoreDuplicates: true });
  if (dErr) return dbError(dErr);

  const path = `${user.id}/${kind}/${crypto.randomUUID()}.${TYPES[file.type]}`;
  const { error: upErr } = await admin.storage.from("coach-documents").upload(path, file, { contentType: file.type });
  if (upErr) return { error: `Fișierul nu a putut fi încărcat: ${upErr.message}` };
  const { error } = await admin.from("coach_document_files").insert({ user_id: user.id, kind, path, mime: file.type, size: file.size });
  if (error) {
    await admin.storage.from("coach-documents").remove([path]);
    return dbError(error);
  }
  refresh();
  return { ok: "Fișierul a fost încărcat." };
}

export async function deleteCoachDocumentFile(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const admin = createSupabaseAdmin();
  const { data: f } = await admin.from("coach_document_files").select("id, user_id, path").eq("id", str(fd, "file_id")).maybeSingle();
  if (!f || (f.user_id !== user.id && !user.isAdmin)) return { error: "Nu puteți șterge acest fișier." };
  const { error } = await admin.from("coach_document_files").delete().eq("id", f.id);
  if (error) return dbError(error);
  await admin.storage.from("coach-documents").remove([f.path]);
  refresh();
  return { ok: "Fișierul a fost șters." };
}
