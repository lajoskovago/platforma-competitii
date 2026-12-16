"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isImpersonating } from "@/lib/impersonation";
import { TERMS_VERSION } from "@/lib/legal";
import { notifyUsers } from "@/lib/notify";
import { sendPush } from "@/lib/push";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { readSkills } from "@/lib/format";

export async function updateMyProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const fullName = str(fd, "full_name");
  if (!fullName) return { error: "Completați numele." };
  const supabase = await createSupabaseServer();
  const city = str(fd, "city");
  if (user.isOfficial && !city) return { error: "Completați orașul." };
  const official: { city?: string; table_skills?: string[] } = user.isOfficial
    ? { city, ...(user.isTableOfficial ? { table_skills: readSkills(fd) } : {}) }
    : {};
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, phone: str(fd, "phone") || null, ...official })
    .eq("id", user.id);
  if (error) return dbError(error);
  refresh();
  return { ok: "Datele au fost salvate." };
}

/** The user accepts the current Terms and Privacy Policy (the screen shown before the app). */
export async function acceptTerms(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  if (fd.get("terms") !== "on") return { error: "Bifați că acceptați Termenii și Politica de confidențialitate." };
  if (await isImpersonating()) return { error: "În modul suport nu se acceptă termenii în numele utilizatorului." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("accept_terms", { p_version: TERMS_VERSION });
  if (error) return dbError(error);
  refresh();
  return { ok: "Mulțumim!" };
}

/** A coach / club manager confirms once that the club has the parents' agreement for its players. */
export async function confirmClubData(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  if (fd.get("confirm") !== "on") return { error: "Bifați confirmarea." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("confirm_club_data");
  if (error) return dbError(error);
  refresh();
  return { ok: "Confirmarea a fost salvată." };
}

/**
 * Deletes the user's own account. Officials with nominations or payments keep their history
 * (needed for the games' records and accounting): for them the request goes to the platform admin.
 */
export async function deleteMyAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (str(fd, "confirm").toUpperCase() !== "STERGE") return { error: "Scrieți STERGE pentru a confirma." };
  if (await isImpersonating()) return { error: "În modul suport nu se poate șterge contul utilizatorului." };
  if (user.isMaster) return { error: "Contul administratorului platformei nu se poate șterge de aici." };

  const admin = createSupabaseAdmin();
  const [{ count: nominations }, { count: payouts }, { data: masters }] = await Promise.all([
    admin.from("game_officials").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    admin.from("official_payouts").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    admin.from("profiles").select("id").eq("role", "master_admin"),
  ]);
  const masterIds = (masters ?? []).map((m) => m.id);
  const who = `${user.fullName || user.email} (${user.email})`;

  if ((nominations ?? 0) + (payouts ?? 0) > 0) {
    await Promise.all([
      sendPush(masterIds, {
        title: "Cerere de ștergere a contului",
        body: `${who} cere ștergerea contului. Are nominalizări / decont: verificați ce date trebuie păstrate.`,
        url: "/admin/utilizatori",
        tag: `delete-${user.id}`,
      }),
      notifyUsers(masterIds, "Cerere de ștergere a contului", `${who} a cerut ștergerea contului (are nominalizări sau decont).`),
    ]);
    return {
      ok:
        "Cererea a fost trimisă administratorului platformei. Contul are nominalizări sau plăți, care trebuie păstrate " +
        "pentru istoricul meciurilor și evidența contabilă; restul datelor se șterg în cel mult o lună.",
    };
  }

  // coach documents live in storage: remove the files first (the rows go with the profile)
  const { data: files } = await admin.from("coach_document_files").select("path").eq("user_id", user.id);
  if (files?.length) await admin.storage.from("coach-documents").remove(files.map((f) => f.path));

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[delete-account] failed", error);
    return { error: "Contul nu a putut fi șters. Scrieți-ne și îl ștergem noi." };
  }
  await sendPush(masterIds, { title: "Cont șters", body: `${who} și-a șters contul.`, url: "/admin/utilizatori" });
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect("/?cont-sters=1");
}
