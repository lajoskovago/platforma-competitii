"use client";

import { track } from "@/components/analytics";
import { unblockSteps } from "@/lib/notification-help";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getFollows, saveFollows } from "@/app/(public)/urmaresc/actions";

/**
 * Following teams on the public site (no account): the device's push subscription is the key.
 * One shared store per page, so every ⭐ button shows the same state.
 */

export type Support = "loading" | "ok" | "ios-install" | "unsupported" | "denied";
type State = { support: Support; teamIds: string[]; clubIds: string[]; busy: boolean; message: string };

let state: State = { support: "loading", teamIds: [], clubIds: [], busy: false, message: "" };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const SERVER_STATE = state;

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function vapidKey() {
  const raw = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/^NEXT_PUBLIC_VAPID_PUBLIC_KEY=/, "")
    .replace(/\s+/g, "")
    .replace(/=+$/, "");
  const padding = "=".repeat((4 - (raw.length % 4)) % 4);
  const bin = atob((raw + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...bin].map((c) => c.charCodeAt(0)));
}

let started = false;
async function init() {
  if (started) return;
  started = true;
  if (isIos() && !isStandalone()) return set({ support: "ios-install" });
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return set({ support: "unsupported" });
  if (Notification.permission === "denied") return set({ support: "denied" });
  try {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    set({ support: "ok", ...(sub ? await getFollows(sub.endpoint) : { teamIds: [], clubIds: [] }) });
  } catch {
    set({ support: "ok" });
  }
}

async function deviceSubscription() {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    if (permission === "denied") set({ support: "denied" });
    return null;
  }
  return (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKey() }));
}

/** Follow / unfollow one team on this device. */
export async function toggleFollow(teamId: string) {
  if (state.busy || state.support !== "ok") return;
  set({ busy: true, message: "" });
  try {
    const sub = await deviceSubscription();
    if (!sub) return set({ message: "Permiteți notificările ca să urmăriți echipa." });
    const following = state.teamIds.includes(teamId);
    const next = following ? state.teamIds.filter((t) => t !== teamId) : [...state.teamIds, teamId];
    const res = await saveFollows(sub.toJSON(), next, navigator.userAgent, state.clubIds);
    if ("error" in res) return set({ message: res.error });
    set({ teamIds: res.teamIds, clubIds: res.clubIds, message: following ? "Nu mai urmăriți echipa." : "Urmăriți echipa: veți primi notificări." });
  } catch {
    set({ message: "Notificările nu au putut fi pornite pe acest dispozitiv." });
  } finally {
    set({ busy: false });
  }
}

/** Follow / unfollow a whole club (its posts and the games of all its teams) on this device. */
export async function toggleFollowClub(clubId: string) {
  if (state.busy || state.support !== "ok") return;
  set({ busy: true, message: "" });
  try {
    const sub = await deviceSubscription();
    if (!sub) return set({ message: "Permiteți notificările ca să urmăriți clubul." });
    const following = state.clubIds.includes(clubId);
    const next = following ? state.clubIds.filter((c) => c !== clubId) : [...state.clubIds, clubId];
    const res = await saveFollows(sub.toJSON(), state.teamIds, navigator.userAgent, next);
    if ("error" in res) return set({ message: res.error });
    set({
      teamIds: res.teamIds,
      clubIds: res.clubIds,
      message: following ? "Nu mai urmăriți clubul." : "Urmăriți clubul: veți primi noutățile și meciurile tuturor echipelor.",
    });
  } catch {
    set({ message: "Notificările nu au putut fi pornite pe acest dispozitiv." });
  } finally {
    set({ busy: false });
  }
}

export function useFollows() {
  const s = useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
  useEffect(() => {
    void init();
  }, []);
  return s;
}

/** How to get notifications when this device can't (iPhone in Safari, blocked, old browser). */
export function SupportHint({ support }: { support: Support }) {
  if (support === "ios-install")
    return (
      <p className="text-xs text-slate-600">
        Pe iPhone: apăsați <b>Distribuie</b> → <b>Adaugă pe ecranul principal</b>, deschideți site-ul din iconița nouă și apăsați
        din nou ⭐.
      </p>
    );
  if (support === "denied")
    return <p className="text-xs text-slate-600">Notificările sunt blocate pentru acest site. {unblockSteps()}</p>;
  if (support === "unsupported") return <p className="text-xs text-slate-600">Acest browser nu poate primi notificări.</p>;
  return null;
}

/** "⭐ Urmăresc echipa" button. */
export function FollowButton({ teamId, variant = "light" }: { teamId: string; variant?: "light" | "dark" }) {
  const s = useFollows();
  const [touched, setTouched] = useState(false);
  const following = s.teamIds.includes(teamId);
  const base = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition disabled:opacity-60";
  const look = following
    ? "bg-accent-400 text-brand-900"
    : variant === "dark"
      ? "bg-white/15 text-white hover:bg-white/25"
      : "border border-slate-300 bg-white text-brand-900 hover:border-brand-400";
  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={s.busy || s.support === "loading"}
        onClick={() => {
          setTouched(true);
          if (s.support === "ok") {
            track(following ? "Nu mai urmăresc echipa" : "Urmăresc echipa");
            void toggleFollow(teamId);
          }
        }}
        className={`${base} ${look}`}
        aria-pressed={following}
      >
        <span aria-hidden>{following ? "★" : "☆"}</span>
        {following ? "Urmăresc echipa" : "Urmărește echipa"}
      </button>
      {touched && s.support !== "ok" && (
        <div className={variant === "dark" ? "rounded-lg bg-white p-2" : ""}>
          <SupportHint support={s.support} />
        </div>
      )}
      {touched && s.message && <p className={`text-xs ${variant === "dark" ? "text-brand-100" : "text-slate-600"}`}>{s.message}</p>}
      {touched && following && (
        <Link href="/urmaresc" className={`block text-xs underline ${variant === "dark" ? "text-brand-100" : "text-slate-500"}`}>
          Echipele urmărite
        </Link>
      )}
    </div>
  );
}

/** "⭐ Urmăresc clubul" button (club page). */
/** On the club header: the club's accent colour when not followed yet; text inherits the header colour. */
export function FollowClubButton({ clubId, accent, onAccent }: { clubId: string; accent: string; onAccent: string }) {
  const s = useFollows();
  const [touched, setTouched] = useState(false);
  const following = s.clubIds.includes(clubId);
  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={s.busy || s.support === "loading"}
        onClick={() => {
          setTouched(true);
          if (s.support === "ok") {
            track(following ? "Nu mai urmăresc clubul" : "Urmăresc clubul");
            void toggleFollowClub(clubId);
          }
        }}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold shadow-sm transition disabled:opacity-60 ${
          following ? "bg-current/15 hover:bg-current/25" : "hover:opacity-90"
        }`}
        style={following ? undefined : { background: accent, color: onAccent }}
        aria-pressed={following}
      >
        <span aria-hidden>{following ? "★" : "☆"}</span>
        {following ? "Urmăresc clubul" : "Urmărește clubul"}
      </button>
      {touched && s.support !== "ok" && (
        <div className="rounded-lg bg-white p-2">
          <SupportHint support={s.support} />
        </div>
      )}
      {touched && s.message && <p className="text-xs opacity-80">{s.message}</p>}
    </div>
  );
}
