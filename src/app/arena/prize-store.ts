/**
 * Prizes won in the arena, remembered on the fan's phone, so a winner who leaves the game page
 * (back to the home screen, closed tab) still finds the code until they get to the prize desk.
 * The code also stays on the server, and the organiser's remote lists it.
 */
export type SavedPrize = {
  pin: string;
  sessionId: string;
  code: string;
  nickname: string;
  place: number;
  title: string;
  club: string;
  at: number;
};

const KEY = "fivecourt-arena-prizes";
/** how long the reminder stays on the phone */
export const PRIZE_KEEP_MS = 3 * 60 * 60 * 1000;

export function listPrizes(now = Date.now()): SavedPrize[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "[]") as SavedPrize[];
    return all.filter((p) => p && p.code && now - p.at < PRIZE_KEEP_MS);
  } catch {
    return [];
  }
}

export function savePrize(p: Omit<SavedPrize, "at">) {
  try {
    const list = listPrizes().filter((x) => x.sessionId !== p.sessionId);
    const kept = listPrizes().find((x) => x.sessionId === p.sessionId);
    // keep the first time it was won, so the 3 hours count from the end of the game
    list.push({ ...p, at: kept?.at ?? Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event("fivecourt-prizes"));
  } catch {}
}

export function forgetPrize(sessionId: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(listPrizes().filter((x) => x.sessionId !== sessionId)));
    window.dispatchEvent(new Event("fivecourt-prizes"));
  } catch {}
}
