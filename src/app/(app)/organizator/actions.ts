"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, type Region } from "@/lib/auth";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { addDays, bucharestIso, roundRobin } from "@/lib/competitions";
import { slugify } from "@/lib/public-site";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { publicDataChanged } from "@/lib/supabase/public";

// Every write goes through the logged-in user's database session, so the database rules
// (can_admin_organiser) decide; the checks here only give clearer messages.
// Pictures are uploaded with the service key after the same check.

const IMG_TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };
const MAX_IMG_BYTES = 800_000;
const NO_RIGHTS: ActionState = { error: "Nu aveți drept să administrați acest organizator." };

async function canAdmin(organiser: string) {
  const user = await requireUser();
  return user.isMaster || user.customOrganisers.includes(organiser);
}

async function competitionOrganiser(competitionId: string) {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.from("competitions").select("organiser").eq("id", competitionId).maybeSingle();
  return data?.organiser ?? null;
}

async function groupOrganiser(groupId: string) {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.rpc("stage_group_organiser", { p_group: groupId });
  return (data as string | null) ?? null;
}

const kebab = (s: string) => slugify(s).replace(/^stire$/, "");
const nullIfEmpty = (s: string) => (s ? s : null);
const ACCENT = /^#[0-9a-fA-F]{6}$/;

// ------------------------------------------------------------------ organisers (owner)

export async function createOrganiser(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!user.isMaster) return { error: "Doar proprietarul platformei creează organizatori." };
  const name = str(fd, "name");
  const slug = kebab(str(fd, "slug") || name);
  const region = str(fd, "region") as Region | "";
  if (name.length < 3) return { error: "Scrieți numele organizatorului." };
  if (!slug) return { error: "Adresa (slug) nu este validă." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("organisers").insert({
    code: slug,
    slug,
    name,
    kind: "custom",
    region: region || null,
    created_by: user.id,
  });
  if (error) return error.code === "23505" ? { error: "Există deja un organizator cu această adresă." } : dbError(error);
  redirect(`/organizator/${slug}`);
}

export async function deleteOrganiser(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!user.isMaster) return NO_RIGHTS;
  const code = str(fd, "organiser");
  const supabase = await createSupabaseServer();
  const { count } = await supabase.from("competitions").select("id", { count: "exact", head: true }).eq("organiser", code);
  if (count) return { error: "Organizatorul are competiții. Ștergeți-le întâi." };
  const { error } = await supabase.from("organisers").delete().eq("code", code).eq("kind", "custom");
  if (error) return dbError(error);
  redirect("/organizator");
}

// ------------------------------------------------------------------ organiser profile and branding

export async function updateOrganiser(_: ActionState, fd: FormData): Promise<ActionState> {
  const code = str(fd, "organiser");
  if (!(await canAdmin(code))) return NO_RIGHTS;
  const name = str(fd, "name");
  const website = str(fd, "website");
  const accent = str(fd, "accent");
  if (name.length < 3) return { error: "Scrieți numele organizatorului." };
  if (website && !/^https:\/\/\S+$/.test(website)) return { error: "Site-ul trebuie să înceapă cu https://" };
  if (accent && !ACCENT.test(accent)) return { error: "Culoarea nu este validă." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("organisers")
    .update({ name, about: nullIfEmpty(str(fd, "about")), website: nullIfEmpty(website), accent: nullIfEmpty(accent) })
    .eq("code", code);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Salvat." };
}

export async function setOrganiserPublished(_: ActionState, fd: FormData): Promise<ActionState> {
  const code = str(fd, "organiser");
  if (!(await canAdmin(code))) return NO_RIGHTS;
  const published = str(fd, "published") === "1";
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("organisers").update({ published }).eq("code", code);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: published ? "Pagina organizatorului este publică." : "Pagina organizatorului a fost ascunsă." };
}

type ImageTarget = { table: "organisers" | "competitions"; key: string; organiser: string };

async function imageTarget(fd: FormData): Promise<ImageTarget | null> {
  const competitionId = str(fd, "competition_id");
  if (competitionId) {
    const organiser = await competitionOrganiser(competitionId);
    return organiser ? { table: "competitions", key: competitionId, organiser } : null;
  }
  const organiser = str(fd, "organiser");
  return organiser ? { table: "organisers", key: organiser, organiser } : null;
}

function pickImage(fd: FormData): { file: File; ext: string } | ActionState {
  const file = fd.get("image");
  if (!(file instanceof File) || file.size === 0) return { error: "Alegeți o imagine." };
  const ext = IMG_TYPES[file.type];
  if (!ext) return { error: "Imaginea trebuie să fie PNG, JPG sau WebP." };
  if (file.size > MAX_IMG_BYTES) return { error: "Imaginea este prea mare (maxim 800 KB după micșorare)." };
  return { file, ext };
}

type Slot = "logo" | "banner";

async function readImagePath(t: ImageTarget, slot: Slot) {
  const admin = createSupabaseAdmin();
  const { data } =
    t.table === "organisers"
      ? await admin.from("organisers").select("logo_path, banner_path").eq("code", t.key).maybeSingle()
      : await admin.from("competitions").select("logo_path, banner_path").eq("id", t.key).maybeSingle();
  if (!data) return undefined;
  return slot === "banner" ? data.banner_path : data.logo_path;
}

async function writeImagePath(t: ImageTarget, slot: Slot, path: string | null) {
  const admin = createSupabaseAdmin();
  const patch = slot === "banner" ? { banner_path: path } : { logo_path: path };
  const { error } =
    t.table === "organisers"
      ? await admin.from("organisers").update(patch).eq("code", t.key)
      : await admin.from("competitions").update(patch).eq("id", t.key);
  return error;
}

/** Logo or banner of an organiser or of one competition. */
export async function uploadBrandImage(_: ActionState, fd: FormData): Promise<ActionState> {
  const slot: Slot = str(fd, "slot") === "banner" ? "banner" : "logo";
  const target = await imageTarget(fd);
  if (!target || !(await canAdmin(target.organiser))) return NO_RIGHTS;
  const picked = pickImage(fd);
  if (!("file" in picked)) return picked;

  const old = await readImagePath(target, slot);
  if (old === undefined) return { error: "Nu a fost găsit." };
  const admin = createSupabaseAdmin();
  const path = `${target.organiser}/${target.table === "competitions" ? `${target.key}-` : ""}${slot}-${Date.now()}.${picked.ext}`;
  const { error: upErr } = await admin.storage
    .from("brand-assets")
    .upload(path, picked.file, { contentType: picked.file.type, cacheControl: "31536000", upsert: false });
  if (upErr) return { error: "Imaginea nu a putut fi încărcată. Încercați din nou." };
  if (await writeImagePath(target, slot, path)) return { error: "Imaginea nu a putut fi salvată." };
  if (old) await admin.storage.from("brand-assets").remove([old]);
  publicDataChanged();
  refresh();
  return { ok: "Imaginea a fost salvată." };
}

export async function removeBrandImage(_: ActionState, fd: FormData): Promise<ActionState> {
  const slot: Slot = str(fd, "slot") === "banner" ? "banner" : "logo";
  const target = await imageTarget(fd);
  if (!target || !(await canAdmin(target.organiser))) return NO_RIGHTS;
  const old = await readImagePath(target, slot);
  if (!old) return { ok: "Nu există imagine." };
  await writeImagePath(target, slot, null);
  const admin = createSupabaseAdmin();
  await admin.storage.from("brand-assets").remove([old]);
  publicDataChanged();
  refresh();
  return { ok: "Imaginea a fost ștearsă." };
}

export async function addSponsor(_: ActionState, fd: FormData): Promise<ActionState> {
  const organiser = str(fd, "organiser");
  if (!(await canAdmin(organiser))) return NO_RIGHTS;
  const name = str(fd, "name");
  const url = str(fd, "url");
  if (!name) return { error: "Scrieți numele sponsorului." };
  if (url && !/^https:\/\/\S+$/.test(url)) return { error: "Linkul trebuie să înceapă cu https://" };
  const picked = pickImage(fd);
  if (!("file" in picked)) return picked;
  const competitionId = nullIfEmpty(str(fd, "competition_id"));

  const admin = createSupabaseAdmin();
  const path = `${organiser}/sponsor-${Date.now()}.${picked.ext}`;
  const { error: upErr } = await admin.storage
    .from("brand-assets")
    .upload(path, picked.file, { contentType: picked.file.type, cacheControl: "31536000", upsert: false });
  if (upErr) return { error: "Logo-ul nu a putut fi încărcat. Încercați din nou." };
  const supabase = await createSupabaseServer();
  const { count } = await supabase.from("sponsors").select("id", { count: "exact", head: true }).eq("organiser", organiser);
  const { error } = await supabase
    .from("sponsors")
    .insert({ organiser, competition_id: competitionId, name, url: nullIfEmpty(url), logo_path: path, position: count ?? 0 });
  if (error) {
    await admin.storage.from("brand-assets").remove([path]);
    return dbError(error);
  }
  publicDataChanged();
  refresh();
  return { ok: "Sponsorul a fost adăugat." };
}

export async function removeSponsor(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createSupabaseServer();
  const { data: s } = await supabase.from("sponsors").select("organiser, logo_path").eq("id", str(fd, "id")).maybeSingle();
  if (!s || !(await canAdmin(s.organiser))) return NO_RIGHTS;
  const { error } = await supabase.from("sponsors").delete().eq("id", str(fd, "id"));
  if (error) return dbError(error);
  await createSupabaseAdmin().storage.from("brand-assets").remove([s.logo_path]);
  publicDataChanged();
  refresh();
  return { ok: "Sponsorul a fost șters." };
}

// ------------------------------------------------------------------ competitions

export async function createCompetition(_: ActionState, fd: FormData): Promise<ActionState> {
  const organiser = str(fd, "organiser");
  if (!(await canAdmin(organiser))) return NO_RIGHTS;
  const name = str(fd, "name");
  const season = str(fd, "season") || "2026-2027";
  if (name.length < 2) return { error: "Scrieți numele competiției." };
  const slug = kebab(str(fd, "slug") || `${name}-${season}`);
  if (!slug) return { error: "Adresa (slug) nu este validă." };

  const supabase = await createSupabaseServer();
  // each competition has its own category, so its teams never mix with the youth championships
  const { data: cat, error: catErr } = await supabase
    .from("categories")
    .insert({ code: `${organiser}-${slug}`.slice(0, 120), name: str(fd, "category") || name, scope: "custom", organiser, sort_order: 900 })
    .select("id")
    .single();
  if (catErr) return catErr.code === "23505" ? { error: "Există deja o competiție cu această adresă." } : dbError(catErr);
  const { data: comp, error } = await supabase
    .from("competitions")
    .insert({ organiser, category_id: cat.id, name, slug, season })
    .select("id")
    .single();
  if (error) {
    await supabase.from("categories").delete().eq("id", cat.id);
    return error.code === "23505" ? { error: "Există deja o competiție cu această adresă." } : dbError(error);
  }
  redirect(`/organizator/${organiser}/${comp.id}`);
}

export async function updateCompetition(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = str(fd, "competition_id");
  const organiser = await competitionOrganiser(id);
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const name = str(fd, "name");
  const accent = fd.get("accent_on") ? str(fd, "accent") : "";
  const status = str(fd, "status");
  if (name.length < 2) return { error: "Scrieți numele competiției." };
  if (accent && !ACCENT.test(accent)) return { error: "Culoarea nu este validă." };
  if (!["draft", "published", "finished"].includes(status)) return { error: "Alegeți starea." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("competitions")
    .update({
      name,
      season: str(fd, "season") || "2026-2027",
      about: nullIfEmpty(str(fd, "about")),
      accent: nullIfEmpty(accent),
      status,
    })
    .eq("id", id);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Salvat." };
}

export async function deleteCompetition(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = str(fd, "competition_id");
  const supabase = await createSupabaseServer();
  const { data: comp } = await supabase.from("competitions").select("organiser, category_id").eq("id", id).maybeSingle();
  if (!comp || !(await canAdmin(comp.organiser))) return NO_RIGHTS;
  const { count } = await supabase.from("teams").select("id", { count: "exact", head: true }).eq("category_id", comp.category_id);
  if (count) return { error: "Competiția are echipe înscrise. Scoateți-le întâi (sau treceți-o pe „Ciornă”)." };
  const { error } = await supabase.from("competitions").delete().eq("id", id);
  if (error) return dbError(error);
  await supabase.from("categories").delete().eq("id", comp.category_id);
  publicDataChanged();
  redirect(`/organizator/${comp.organiser}`);
}

// ------------------------------------------------------------------ teams

export async function addCompetitionTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  const competitionId = str(fd, "competition_id");
  const supabase = await createSupabaseServer();
  const { data: comp } = await supabase
    .from("competitions")
    .select("organiser, category_id, org:organisers(region)")
    .eq("id", competitionId)
    .maybeSingle();
  if (!comp || !(await canAdmin(comp.organiser))) return NO_RIGHTS;

  let clubId = str(fd, "club_id");
  const newClub = str(fd, "club_name");
  if (!clubId && !newClub) return { error: "Alegeți clubul sau scrieți numele unui club nou." };
  if (!clubId) {
    const { data: club, error } = await supabase
      .from("clubs")
      .insert({ name: newClub, city: nullIfEmpty(str(fd, "city")), region: comp.org?.region ?? null })
      .select("id")
      .single();
    if (error) return dbError(error);
    clubId = club.id;
  }
  let teamName = str(fd, "team_name");
  if (!teamName) {
    const { data: club } = await supabase.from("clubs").select("name").eq("id", clubId).maybeSingle();
    teamName = club?.name ?? newClub;
  }
  const { error } = await supabase.from("teams").insert({ club_id: clubId, category_id: comp.category_id, name: teamName });
  if (error) return error.code === "23505" ? { error: "O echipă cu acest nume este deja înscrisă." } : dbError(error);
  publicDataChanged();
  refresh();
  return { ok: `${teamName} a fost înscrisă.` };
}

export async function removeCompetitionTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  const teamId = str(fd, "team_id");
  const organiser = await competitionOrganiser(str(fd, "competition_id"));
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const supabase = await createSupabaseServer();
  const { count } = await supabase
    .from("games")
    .select("id", { count: "exact", head: true })
    .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`);
  if (count) return { error: "Echipa are meciuri în program. Ștergeți întâi meciurile ei." };
  const { error } = await supabase.from("teams").delete().eq("id", teamId);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Echipa a fost scoasă." };
}

// ------------------------------------------------------------------ stages and groups

const GROUP_LETTERS = "ABCDEFGHIJKLMNOP";

export async function addStage(_: ActionState, fd: FormData): Promise<ActionState> {
  const competitionId = str(fd, "competition_id");
  const organiser = await competitionOrganiser(competitionId);
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const kind = str(fd, "kind");
  if (!["league", "groups", "knockout"].includes(kind)) return { error: "Alegeți formatul fazei." };
  const legs = Math.min(4, Math.max(1, Number(str(fd, "legs")) || 1));
  const groupCount = kind === "groups" ? Math.min(16, Math.max(2, Number(str(fd, "groups")) || 2)) : 1;
  const defaultName = kind === "league" ? "Sezonul regulat" : kind === "groups" ? "Faza grupelor" : "Playoff";
  const supabase = await createSupabaseServer();
  const { count } = await supabase
    .from("competition_stages")
    .select("id", { count: "exact", head: true })
    .eq("competition_id", competitionId);
  const { data: stage, error } = await supabase
    .from("competition_stages")
    .insert({ competition_id: competitionId, name: str(fd, "name") || defaultName, kind, legs, position: count ?? 0 })
    .select("id")
    .single();
  if (error) return dbError(error);
  const groups = Array.from({ length: groupCount }, (_, i) => ({
    stage_id: stage.id,
    name: kind === "groups" ? `Grupa ${GROUP_LETTERS[i]}` : kind === "league" ? "Clasament" : "Meciuri",
    position: i,
  }));
  const { error: gErr } = await supabase.from("stage_groups").insert(groups);
  if (gErr) return dbError(gErr);
  publicDataChanged();
  refresh();
  return { ok: "Faza a fost adăugată." };
}

export async function deleteStage(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createSupabaseServer();
  const stageId = str(fd, "stage_id");
  const { data: stage } = await supabase.from("competition_stages").select("competition_id").eq("id", stageId).maybeSingle();
  const organiser = stage ? await competitionOrganiser(stage.competition_id) : null;
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const { data: groups } = await supabase.from("stage_groups").select("id").eq("stage_id", stageId);
  const ids = (groups ?? []).map((g) => g.id);
  if (ids.length) {
    const { count } = await supabase
      .from("games")
      .select("id", { count: "exact", head: true })
      .in("stage_group_id", ids)
      .neq("status", "scheduled");
    if (count) return { error: "Faza are meciuri jucate și nu poate fi ștearsă." };
  }
  const { error } = await supabase.from("competition_stages").delete().eq("id", stageId);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Faza a fost ștearsă." };
}

/** Which teams play in a group (checkboxes). Teams with games in the group stay. */
export async function setGroupTeams(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const organiser = await groupOrganiser(groupId);
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const wanted = new Set(fd.getAll("team_id").map(String));
  const supabase = await createSupabaseServer();
  const [{ data: current }, { data: games }] = await Promise.all([
    supabase.from("stage_group_teams").select("team_id").eq("group_id", groupId),
    supabase.from("games").select("home_team_id, away_team_id").eq("stage_group_id", groupId),
  ]);
  const playing = new Set((games ?? []).flatMap((g) => [g.home_team_id, g.away_team_id]).filter(Boolean) as string[]);
  const have = new Set((current ?? []).map((r) => r.team_id));
  const toRemove = [...have].filter((t) => !wanted.has(t));
  const blocked = toRemove.filter((t) => playing.has(t));
  if (blocked.length) return { error: "O echipă care are deja meciuri în această grupă nu poate fi scoasă. Ștergeți întâi meciurile." };
  const toAdd = [...wanted].filter((t) => !have.has(t));
  if (toRemove.length) {
    const { error } = await supabase.from("stage_group_teams").delete().eq("group_id", groupId).in("team_id", toRemove);
    if (error) return dbError(error);
  }
  if (toAdd.length) {
    const { error } = await supabase.from("stage_group_teams").insert(toAdd.map((team_id) => ({ group_id: groupId, team_id })));
    if (error) return dbError(error);
  }
  publicDataChanged();
  refresh();
  return { ok: "Echipele au fost salvate." };
}

// ------------------------------------------------------------------ games

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/** Every team against every team (once per leg), one round every N days. */
export async function generateSchedule(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const organiser = await groupOrganiser(groupId);
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const start = str(fd, "start");
  const time = str(fd, "time") || "19:00";
  const every = Math.min(60, Math.max(1, Number(str(fd, "every")) || 7));
  if (!DATE.test(start)) return { error: "Alegeți data primei etape." };
  if (!TIME.test(time)) return { error: "Ora nu este validă." };

  const supabase = await createSupabaseServer();
  const [{ data: group }, { data: teams }, { count }] = await Promise.all([
    supabase.from("stage_groups").select("stage:competition_stages(legs)").eq("id", groupId).maybeSingle(),
    supabase.from("stage_group_teams").select("team_id, seed").eq("group_id", groupId),
    supabase.from("games").select("id", { count: "exact", head: true }).eq("stage_group_id", groupId),
  ]);
  if (count) return { error: "Grupa are deja meciuri. Ștergeți-le întâi dacă vreți un program nou." };
  const ids = (teams ?? []).map((t) => t.team_id);
  if (ids.length < 2) return { error: "Adăugați cel puțin două echipe în grupă." };
  // random order, so the generator does not always favour the first team added
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const pairings = roundRobin(ids, group?.stage?.legs ?? 1);
  const gymId = nullIfEmpty(str(fd, "gym_id"));
  const rows = pairings.map((p) => ({
    competition: "custom" as const,
    stage_group_id: groupId,
    home_team_id: p.home,
    away_team_id: p.away,
    label: `Etapa ${p.round}`,
    starts_at: bucharestIso(addDays(start, (p.round - 1) * every), time),
    gym_id: gymId,
  }));
  const { error } = await supabase.from("games").insert(rows);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: `Au fost create ${rows.length} meciuri în ${Math.max(...pairings.map((p) => p.round))} etape.` };
}

export async function addGame(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const organiser = await groupOrganiser(groupId);
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const home = str(fd, "home_team_id");
  const away = str(fd, "away_team_id");
  const date = str(fd, "date");
  const time = str(fd, "time") || "19:00";
  if (!home || !away || home === away) return { error: "Alegeți două echipe diferite." };
  if (!DATE.test(date) || !TIME.test(time)) return { error: "Alegeți data și ora." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("games").insert({
    competition: "custom",
    stage_group_id: groupId,
    home_team_id: home,
    away_team_id: away,
    label: nullIfEmpty(str(fd, "label")),
    starts_at: bucharestIso(date, time),
    gym_id: nullIfEmpty(str(fd, "gym_id")),
  });
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Meciul a fost adăugat." };
}

export async function updateGame(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = str(fd, "game_id");
  const supabase = await createSupabaseServer();
  const { data: game } = await supabase.from("games").select("stage_group_id").eq("id", id).maybeSingle();
  const organiser = game?.stage_group_id ? await groupOrganiser(game.stage_group_id) : null;
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const date = str(fd, "date");
  const time = str(fd, "time");
  if (!DATE.test(date) || !TIME.test(time)) return { error: "Alegeți data și ora." };
  const hs = str(fd, "home_score");
  const as = str(fd, "away_score");
  const scored = hs !== "" && as !== "";
  if ((hs === "") !== (as === "")) return { error: "Completați ambele scoruri (sau niciunul)." };
  const status = scored ? "played" : "scheduled";
  const { error } = await supabase
    .from("games")
    .update({
      starts_at: bucharestIso(date, time),
      gym_id: nullIfEmpty(str(fd, "gym_id")),
      label: nullIfEmpty(str(fd, "label")),
      home_score: scored ? Number(hs) : null,
      away_score: scored ? Number(as) : null,
      status,
    })
    .eq("id", id);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Meciul a fost salvat." };
}

export async function deleteGame(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = str(fd, "game_id");
  const supabase = await createSupabaseServer();
  const { data: game } = await supabase.from("games").select("stage_group_id, status").eq("id", id).maybeSingle();
  const organiser = game?.stage_group_id ? await groupOrganiser(game.stage_group_id) : null;
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const { error } = await supabase.from("games").delete().eq("id", id);
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Meciul a fost șters." };
}

/** Delete every not-yet-played game of a group (to regenerate the program). */
export async function clearGroupSchedule(_: ActionState, fd: FormData): Promise<ActionState> {
  const groupId = str(fd, "group_id");
  const organiser = await groupOrganiser(groupId);
  if (!organiser || !(await canAdmin(organiser))) return NO_RIGHTS;
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("games").delete().eq("stage_group_id", groupId).eq("status", "scheduled");
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Meciurile nejucate au fost șterse." };
}

export async function addGym(_: ActionState, fd: FormData): Promise<ActionState> {
  const organiser = str(fd, "organiser");
  if (!(await canAdmin(organiser))) return NO_RIGHTS;
  const name = str(fd, "name");
  const city = str(fd, "city");
  if (!name || !city) return { error: "Scrieți numele sălii și orașul." };
  const user = await requireUser();
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("gyms")
    .insert({ name, city, address: nullIfEmpty(str(fd, "address")), created_by: user.id });
  if (error) return dbError(error);
  refresh();
  return { ok: "Sala a fost adăugată." };
}
