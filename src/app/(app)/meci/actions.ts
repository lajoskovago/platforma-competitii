"use server";

import { refresh } from "next/cache";
import { publicDataChanged } from "@/lib/supabase/public";
import { after } from "next/server";
import { alertRefusal } from "@/lib/nomination-alerts";
import { redirect } from "next/navigation";
import { isNominator, requireUser } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { dbError, str, type ActionState } from "@/lib/action-state";
import { POSITION_LABEL, bucharestToISO, type OfficialPosition } from "@/lib/format";
import { cleanStreamUrl } from "@/lib/stream";
import {
  notifyGameChanges,
  describe,
  gameInfo,
  notifyNominated,
  notifyNominatedMany,
  notifyNominationCancelled,
  notifyNominationCancelledMany,
  prepareGameCancellation,
  snapshotGames,
} from "@/lib/push";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

// ---------------------------------------------------------------------------
// Nominations (admins of the game's region; enforced by RLS)
// ---------------------------------------------------------------------------
/**
 * All positions of a game (and the scoresheet type) in one save.
 * Form fields: `user_id__<position>` for every position (empty = free).
 * Changed positions are cleared first and then filled, so people can be swapped between positions.
 */
type Existing = { id: string; position: string; user_id: string; status: string };
type Chosen = { position: OfficialPosition; userId: string };

/**
 * Sets the chosen positions of one game (empty userId = nobody); positions not in `chosen` stay as they are.
 * Same rules for the game page and the period grid: one person, one active position per game.
 */
async function applyGameNominations(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  gameId: string,
  existing: Existing[],
  chosen: Chosen[],
): Promise<
  | { error: string; touched: boolean }
  | { added: Chosen[]; removed: Existing[]; changes: number; stillOn: Set<string> }
> {
  const withCurrent = chosen.map((c) => ({ ...c, current: existing.find((e) => e.position === c.position) }));
  const changes = withCurrent.filter((c) => (c.current?.user_id ?? "") !== c.userId);

  // final state of the game: untouched positions + chosen ones
  const finalState = new Map<string, { userId: string; status: string }>();
  for (const e of existing) finalState.set(e.position, { userId: e.user_id, status: e.status });
  for (const c of withCurrent) {
    if (!c.userId) finalState.delete(c.position);
    else if (c.current?.user_id !== c.userId) finalState.set(c.position, { userId: c.userId, status: "pending" });
  }
  const active = new Map<string, string>();
  for (const [pos, v] of finalState) {
    if (v.status === "rejected") continue; // refused, kept as history
    const other = active.get(v.userId);
    if (other) {
      return {
        error: `Aceeași persoană este aleasă la ${POSITION_LABEL[other as OfficialPosition]} și la ${POSITION_LABEL[pos as OfficialPosition]}.`,
        touched: false,
      };
    }
    active.set(v.userId, pos);
  }
  if (!changes.length) return { added: [], removed: [], changes: 0, stillOn: new Set() };

  const removed = changes.filter((c) => c.current).map((c) => c.current!);
  if (removed.length) {
    const { error } = await supabase
      .from("game_officials")
      .delete()
      .in(
        "id",
        removed.map((r) => r.id),
      );
    if (error) return { error: dbError(error).error ?? "Eroare la salvare.", touched: false };
  }
  const added = changes.filter((c) => c.userId).map(({ position, userId }) => ({ position, userId }));
  if (added.length) {
    const { error } = await supabase
      .from("game_officials")
      .insert(added.map((c) => ({ game_id: gameId, position: c.position, user_id: c.userId })));
    if (error) {
      if (error.code === "23505") return { error: "O persoană este deja nominalizată la acest meci.", touched: true };
      return { error: dbError(error).error ?? "Eroare la salvare.", touched: true };
    }
  }
  const stillOn = new Set([...finalState.values()].map((v) => v.userId));
  return { added, removed, changes: changes.length, stillOn };
}

export async function saveNominations(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!isNominator(me)) return { error: "Nu aveți drept de nominalizare." }; // per-region check: RLS
  const gameId = str(fd, "game_id");
  const supabase = await createSupabaseServer();

  const [{ data: game }, { data: existingRows }] = await Promise.all([
    supabase.from("games").select("scoresheet").eq("id", gameId).maybeSingle(),
    supabase.from("game_officials").select("id, position, user_id, status").eq("game_id", gameId),
  ]);
  if (!game) return { error: "Meciul nu a fost găsit." };
  const existing = existingRows ?? [];

  // scoresheet type
  let scoresheetChanged = false;
  if (fd.has("scoresheet")) {
    const v = str(fd, "scoresheet");
    const next = v === "manual" || v === "dss" ? v : null;
    if (next !== game.scoresheet) {
      const { error } = await supabase.rpc("set_game_scoresheet", { p_game_id: gameId, p_scoresheet: next ?? undefined });
      if (error) return dbError(error);
      scoresheetChanged = true;
    }
  }

  const chosen = (Object.keys(POSITION_LABEL) as OfficialPosition[])
    .filter((p) => fd.has(`user_id__${p}`))
    .map((p) => ({ position: p, userId: str(fd, `user_id__${p}`) }));
  const res = await applyGameNominations(supabase, gameId, existing, chosen);
  if ("error" in res) {
    if (res.touched) {
      publicDataChanged();
      refresh();
    }
    return { error: res.error };
  }
  const { added, removed, changes, stillOn } = res;
  if (!changes) {
    if (scoresheetChanged) refresh();
    return { ok: scoresheetChanged ? "Tipul foii de joc a fost salvat." : "Fără modificări." };
  }

  // push: new nominations; people who lost their place (and had not refused) and are no longer on the game
  await Promise.all([
    ...added.map((c) => notifyNominated(c.userId, gameId, c.position)),
    ...removed
      .filter((r) => r.status !== "rejected" && !stillOn.has(r.user_id))
      .map((r) => notifyNominationCancelled(r.user_id, gameId, r.position as OfficialPosition)),
  ]);
  publicDataChanged();
  refresh();
  return {
    ok: `Nominalizările au fost salvate (${changes} ${changes === 1 ? "modificare" : "modificări"}).`,
  };
}

/**
 * Period grid: many games at once. `changes` = JSON [{ g: gameId, p: position, u: userId | "" }].
 * Each game is saved with the same rules as the game page; the database checks the nominator's rights.
 */
export async function saveBulkNominations(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!isNominator(me)) return { error: "Nu aveți drept de nominalizare." };
  let raw: unknown;
  try {
    raw = JSON.parse(str(fd, "changes") || "[]");
  } catch {
    return { error: "Date invalide." };
  }
  const valid = new Set(Object.keys(POSITION_LABEL));
  const list = (Array.isArray(raw) ? raw : [])
    .filter(
      (c): c is { g: string; p: OfficialPosition; u: string } =>
        !!c && typeof c.g === "string" && typeof c.p === "string" && valid.has(c.p) && typeof c.u === "string",
    )
    .slice(0, 2000);
  if (!list.length) return { ok: "Fără modificări." };

  const byGame = new Map<string, Chosen[]>();
  for (const c of list) {
    const arr = byGame.get(c.g) ?? [];
    arr.push({ position: c.p, userId: c.u });
    byGame.set(c.g, arr);
  }
  const supabase = await createSupabaseServer();
  const { data: existingRows } = await supabase
    .from("game_officials")
    .select("id, game_id, position, user_id, status")
    .in("game_id", [...byGame.keys()]);

  const newFor = new Map<string, { gameId: string; position: string }[]>();
  const cancelledFor = new Map<string, { gameId: string; position: string }[]>();
  const errors: string[] = [];
  let total = 0;
  for (const [gameId, chosen] of byGame) {
    const existing = (existingRows ?? []).filter((e) => e.game_id === gameId);
    const res = await applyGameNominations(supabase, gameId, existing, chosen);
    if ("error" in res) {
      const info = await gameInfo(gameId);
      errors.push(`${info ? describe(info) : "Un meci"}: ${res.error}`);
      continue;
    }
    total += res.changes;
    for (const a of res.added) newFor.set(a.userId, [...(newFor.get(a.userId) ?? []), { gameId, position: a.position }]);
    for (const r of res.removed.filter((r) => r.status !== "rejected" && !res.stillOn.has(r.user_id)))
      cancelledFor.set(r.user_id, [...(cancelledFor.get(r.user_id) ?? []), { gameId, position: r.position }]);
  }
  await Promise.all([
    ...[...newFor].map(([uid, items]) => notifyNominatedMany(uid, items)),
    ...[...cancelledFor].map(([uid, items]) => notifyNominationCancelledMany(uid, items)),
  ]);
  if (total) {
    publicDataChanged();
    refresh();
  }
  if (errors.length) {
    return { error: `${total ? `${total} modificări salvate. ` : ""}Nu s-au salvat: ${errors.join(" · ")}` };
  }
  return { ok: total ? `Nominalizările au fost salvate (${total} ${total === 1 ? "modificare" : "modificări"}).` : "Fără modificări." };
}

export async function respondNomination(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const response = str(fd, "response");
  const reason = str(fd, "reason");
  if (response !== "accepted" && response !== "rejected") return { error: "Răspuns invalid." };
  if (response === "rejected" && !reason) return { error: "Motivul refuzului este obligatoriu." };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("respond_to_nomination", {
    p_nomination_id: str(fd, "nomination_id"),
    p_response: response,
    p_reason: reason || undefined,
  });
  if (error) return dbError(error);
  // nominators following this game (referees: whole region; table officials: same city) get a push
  const nominationId = str(fd, "nomination_id");
  if (response === "rejected") after(() => alertRefusal(nominationId));
  publicDataChanged();
  refresh();
  return { ok: response === "accepted" ? "Ați confirmat nominalizarea." : "Ați refuzat nominalizarea." };
}

// ---------------------------------------------------------------------------
// National games
// ---------------------------------------------------------------------------
async function rememberExternal(name: string, userId: string) {
  if (!name) return;
  const supabase = await createSupabaseServer();
  const { data } = await supabase.from("external_clubs").select("id").ilike("name", name).maybeSingle();
  if (!data) await supabase.from("external_clubs").insert({ name, created_by: userId });
}

type Standalone = "national" | "friendly" | "international";
const listPath = (c: Standalone) => (c === "friendly" ? "/amicale" : c === "international" ? "/internationale" : "/national");

/**
 * One side of a standalone game, from the form value:
 *   "team:<id>"  an existing team
 *   "club:<id>"  a club of the region -> its team in this category (created if missing)
 *   "external"   free-text opponent (from outside the region)
 */
async function resolveSide(
  value: string,
  externalName: string,
  categoryId: string,
): Promise<{ team: string | null; ext: string | null; error?: string }> {
  if (value.startsWith("team:")) return { team: value.slice(5), ext: null };
  if (value.startsWith("club:")) {
    const clubId = value.slice(5);
    const admin = createSupabaseAdmin();
    const { data: existing } = await admin
      .from("teams")
      .select("id")
      .eq("club_id", clubId)
      .eq("category_id", categoryId)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (existing) return { team: existing.id, ext: null };
    const { data: club } = await admin.from("clubs").select("name").eq("id", clubId).maybeSingle();
    if (!club) return { team: null, ext: null, error: "Clubul ales nu există." };
    const { data: created, error } = await admin
      .from("teams")
      .insert({ club_id: clubId, category_id: categoryId, name: club.name })
      .select("id")
      .single();
    if (error) return { team: null, ext: null, error: dbError(error).error };
    return { team: created.id, ext: null };
  }
  return { team: null, ext: externalName || null };
}

/** National championship and friendly games share this form. */
export async function saveStandaloneGame(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const competitionIn = str(fd, "competition");
  const competition: Standalone = competitionIn === "friendly" || competitionIn === "international" ? competitionIn : "national";
  const gameId = str(fd, "game_id");
  const categoryId = str(fd, "category_id");
  const date = str(fd, "date");
  const time = str(fd, "time");
  const gymId = str(fd, "gym_id");
  const regionIn = str(fd, "region");
  if (!categoryId) return { error: "Alegeți categoria." };
  if (!DATE_RE.test(date) || !TIME_RE.test(time)) return { error: "Completați data și ora." };
  // regional admins work in their own region; everyone else chooses it
  const region = user.isRegionalAdmin ? user.region : regionIn === "SR5" || regionIn === "SR6" ? regionIn : null;
  if (!region) return { error: "Alegeți regiunea meciului." };

  const homeValue = str(fd, "home_side");
  const awayValue = str(fd, "away_side");
  if (!homeValue) return { error: "Alegeți echipa gazdă." };
  if (!awayValue) return { error: "Alegeți echipa oaspete." };
  if (homeValue === awayValue && homeValue !== "external") return { error: "O echipă nu poate juca cu ea însăși." };

  const supabase = await createSupabaseServer();

  // Non-admins: one side must be their own team, before anything gets created
  if (!user.isAdmin) {
    const sideTeamIds: string[] = [];
    for (const v of [homeValue, awayValue]) {
      if (v.startsWith("team:")) sideTeamIds.push(v.slice(5));
      if (v.startsWith("club:")) {
        const { data: t } = await supabase.from("teams").select("id").eq("club_id", v.slice(5)).eq("category_id", categoryId);
        sideTeamIds.push(...(t ?? []).map((x) => x.id));
        if (user.managedClubIds.includes(v.slice(5))) sideTeamIds.push("own-club");
      }
    }
    if (!sideTeamIds.some((id) => id === "own-club" || user.teamIds.has(id))) {
      return { error: "Una dintre echipe trebuie să fie echipa dvs." };
    }
  }

  const home = await resolveSide(homeValue, str(fd, "home_external"), categoryId);
  if (home.error) return { error: home.error };
  const away = await resolveSide(awayValue, str(fd, "away_external"), categoryId);
  if (away.error) return { error: away.error };
  if (!home.team && !home.ext) return { error: "Scrieți numele echipei gazdă." };
  if (!away.team && !away.ext) return { error: "Scrieți numele echipei oaspete." };
  if (home.team && home.team === away.team) return { error: "O echipă nu poate juca cu ea însăși." };

  // Gym: existing or new
  let gym = gymId && gymId !== "new" ? gymId : null;
  if (gymId === "new") {
    const name = str(fd, "gym_name");
    const city = str(fd, "gym_city");
    if (!name || !city) return { error: "Completați numele și orașul sălii noi." };
    const { data: g, error } = await supabase
      .from("gyms")
      .insert({ name, city, address: str(fd, "gym_address") || null, maps_url: str(fd, "gym_maps_url") || null, created_by: user.id })
      .select("id")
      .single();
    if (error) return dbError(error);
    gym = g.id;
  }

  const row = {
    competition,
    category_id: categoryId,
    region,
    label: str(fd, "label") || null,
    home_team_id: home.team,
    away_team_id: away.team,
    home_external: home.ext,
    away_external: away.ext,
    starts_at: bucharestToISO(date, time),
    gym_id: gym,
  };

  const before = gameId ? await snapshotGames({ gameIds: [gameId] }) : [];
  const { data, error } = gameId
    ? await supabase.from("games").update(row).eq("id", gameId).select("id")
    : await supabase.from("games").insert(row).select("id");
  if (error) return dbError(error);
  if (!data?.length) return { error: "Nu aveți drepturi pentru acest meci." };
  await notifyGameChanges(before);

  await Promise.all([rememberExternal(home.ext ?? "", user.id), rememberExternal(away.ext ?? "", user.id)]);
  redirect(`/meci/${data[0].id}`);
}

export async function deleteStandaloneGame(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const sendCancellation = await prepareGameCancellation([str(fd, "game_id")]);
  const { data, error } = await supabase
    .from("games")
    .delete()
    .eq("id", str(fd, "game_id"))
    .neq("competition", "regional")
    .select("id, competition");
  if (error) return dbError(error);
  if (!data?.length) return { error: "Nu aveți drepturi pentru acest meci." };
  await sendCancellation(); // deleted: tell the nominated officials
  redirect(listPath(data[0].competition as Standalone));
}

// ---------------------------------------------------------------------------
// Unavailability (officials)
// ---------------------------------------------------------------------------
export async function addUnavailability(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!user.isOfficial) return { error: "Doar arbitrii și oficialii pot adăuga indisponibilități." };
  const start = str(fd, "start_date");
  const end = str(fd, "end_date") || start;
  const startTime = str(fd, "start_time");
  const endTime = str(fd, "end_time");
  if (!DATE_RE.test(start) || !DATE_RE.test(end)) return { error: "Alegeți data." };
  if (end < start) return { error: "Data de final este înaintea datei de început." };
  if (startTime && endTime && endTime <= startTime) return { error: "Ora de final trebuie să fie după ora de început." };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("official_unavailability").insert({
    user_id: user.id,
    start_date: start,
    end_date: end,
    start_time: startTime || null,
    end_time: endTime || null,
    note: str(fd, "note") || null,
  });
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: "Indisponibilitatea a fost adăugată." };
}

export async function deleteUnavailability(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("official_unavailability").delete().eq("id", str(fd, "id"));
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Live stream link (who may set it: checked by set_game_stream in the database)
// ---------------------------------------------------------------------------
export async function setGameStream(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const gameId = str(fd, "game_id");
  const clean = cleanStreamUrl(fd.get("remove") ? "" : str(fd, "stream_url"));
  if ("error" in clean) return { error: clean.error };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("set_game_stream", { p_game_id: gameId, p_url: clean.url ?? "" });
  if (error) return dbError(error);
  publicDataChanged();
  refresh();
  return { ok: clean.url ? "Linkul transmisiunii a fost salvat." : "Linkul transmisiunii a fost șters." };
}
