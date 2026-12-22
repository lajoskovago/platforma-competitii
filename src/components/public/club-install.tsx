"use client";

import { Share, X } from "lucide-react";
import { useEffect, useState } from "react";
import { track } from "@/components/analytics";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/**
 * "Instalează aplicația clubului": the club page as an app on the phone, with the club's
 * name, logo and colour (its own manifest). Android / computers: the browser's dialog.
 * iPhone: how to add it from Safari's Share menu. Hidden when already opened as the app.
 */
export function ClubInstall({ clubName, color, textColor }: { clubName: string; color: string; textColor: string }) {
  const [state, setState] = useState<"none" | "android" | "ios" | "other">("none");
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone) return;
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depends on the browser, known only here
    setState(ios ? "ios" : "other");
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
      setState("android");
    };
    const onInstalled = () => setState("none");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (state === "none") return null;

  const click = async () => {
    if (state === "android" && event) {
      await event.prompt();
      const { outcome } = await event.userChoice;
      track("Instalare aplicație club", { club: clubName, rezultat: outcome });
      if (outcome === "accepted") setState("none");
      return;
    }
    setHelp(true);
  };

  return (
    <section className="rounded-2xl border border-subtle bg-surface p-4 shadow-sm">
      <h2 className="mb-1 text-sm font-bold tracking-wide text-slate-500 uppercase">Aplicația clubului</h2>
      <p className="text-sm text-slate-700">Pune {clubName} pe ecranul telefonului: se deschide direct pe pagina clubului.</p>
      <button
        onClick={click}
        className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold shadow-sm hover:opacity-90"
        style={{ background: color, color: textColor }}
      >
        📲 Instalează aplicația clubului
      </button>
      {help && (
        <div className="relative mt-3 rounded-xl bg-subtle-fill p-3 pr-8 text-sm text-slate-700">
          <button onClick={() => setHelp(false)} aria-label="Închide" className="absolute top-1.5 right-1.5 rounded-full p-1.5 text-slate-400 hover:bg-white">
            <X className="size-4" aria-hidden />
          </button>
          {state === "ios" ? (
            <p>
              În Safari apăsați <Share aria-label="Partajează" className="inline size-4 align-text-bottom text-sky-600" />, apoi „Adaugă pe ecranul
              principal”. (Pe iPhone merge doar din Safari.)
            </p>
          ) : (
            <p>
              Din meniul browserului (⋮ sau iconița de lângă adresă) alegeți „Instalează aplicația” sau „Adaugă pe ecranul de pornire”. Pe iPhone:
              Safari → Partajează → „Adaugă pe ecranul principal”.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
