"use client";

import { track } from "@/components/analytics";
import { Share, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand-logo";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const VISITS = "fc:visits";
const DISMISSED = "fc:install-dismissed";
const DAY = 86_400_000;

/**
 * "Add to home screen": from the second day someone uses the site, a small card offers
 * to install it like an app (notifications also work better that way on iPhone).
 * Android / computers: the browser's own install dialog. iPhone: how to do it from Share.
 * Not shown once installed, and not again for 30 days after "Nu acum".
 */
export function InstallPrompt({ className = "" }: { className?: string }) {
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  const [event, setEvent] = useState<InstallEvent | null>(null);
  // a club page offers the club's own app instead (see ClubInstall)
  const clubPage = /^\/cluburi\/[^/]+/.test(usePathname() ?? "");

  useEffect(() => {
    if (clubPage) return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone) return;
    let eligible = false;
    try {
      const dismissed = Number(localStorage.getItem(DISMISSED) ?? 0);
      if (Date.now() - dismissed < 30 * DAY) return;
      // count the days the site was used; offer the install from the second one
      const today = new Date().toISOString().slice(0, 10);
      const days = new Set((localStorage.getItem(VISITS) ?? "").split(",").filter(Boolean));
      days.add(today);
      localStorage.setItem(VISITS, [...days].slice(-10).join(","));
      eligible = days.size >= 2;
    } catch {
      return;
    }
    if (!eligible) return;

    // the browser offers its install dialog only to sites with a service worker
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const ua = navigator.userAgent;
    const iphone = /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    let t: ReturnType<typeof setTimeout> | undefined;
    if (iphone) t = setTimeout(() => setMode("ios"), 4000);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (t) clearTimeout(t);
    };
  }, [clubPage]);

  if (!mode || clubPage) return null;

  const close = () => {
    try {
      localStorage.setItem(DISMISSED, String(Date.now()));
    } catch {}
    setMode(null);
  };

  return (
    <div
      role="dialog"
      aria-label="Instalează FiveCourt"
      className={`fixed inset-x-3 z-40 mx-auto max-w-md rounded-2xl border border-subtle bg-surface p-4 shadow-2xl ${className}`}
    >
      <button onClick={close} aria-label="Închide" className="absolute top-2 right-2 rounded-full p-2 text-slate-400 hover:bg-subtle-fill">
        <X className="size-4" aria-hidden />
      </button>
      <div className="flex items-start gap-3 pr-6">
        <BrandMark size={44} />
        <div className="min-w-0 text-sm text-slate-700">
          <p className="font-bold text-brand-900">Pune FiveCourt pe ecranul telefonului</p>
          {mode === "android" ? (
            <p className="mt-0.5">Se deschide ca o aplicație, direct la program și rezultate.</p>
          ) : (
            <p className="mt-0.5">
              Apăsați <Share aria-label="Partajează" className="inline size-4 align-text-bottom text-sky-600" /> în Safari, apoi
              „Adaugă pe ecranul principal”. Notificările pentru echipe merg doar așa pe iPhone.
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button onClick={close} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-subtle-fill">
          Nu acum
        </button>
        {mode === "android" && event && (
          <button
            onClick={async () => {
              await event.prompt();
              const { outcome } = await event.userChoice;
              track("Instalare aplicație", { rezultat: outcome });
              if (outcome === "accepted") setMode(null);
              else close();
            }}
            className="min-h-10 rounded-lg bg-court-orange-strong px-4 text-sm font-bold text-white hover:bg-court-orange-strong-hover"
          >
            Instalează
          </button>
        )}
      </div>
    </div>
  );
}
