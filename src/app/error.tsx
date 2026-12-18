"use client";

import { useEffect, useState } from "react";
import { StatusPage, primaryButton, secondaryButton } from "@/components/status-page";

/** Any page that fails: a friendly message, "try again", and the error code for support. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    console.error(error);
    const update = () => setOffline(!navigator.onLine);
    queueMicrotask(update);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";

  return (
    <StatusPage
      title={offline ? "Nu aveți internet" : "Ceva n-a mers bine"}
      actions={
        <>
          <button type="button" onClick={() => retry()} className={primaryButton}>
            Încearcă din nou
          </button>
          {/* a full page load on purpose: the app state may be what failed */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className={secondaryButton}>
            Pagina principală
          </a>
        </>
      }
    >
      {offline ? (
        <p>Pagina nu s-a putut încărca. Verificați semnalul sau Wi-Fi-ul și încercați din nou.</p>
      ) : (
        <p>
          Am avut o problemă la încărcarea paginii. Încercați din nou peste câteva secunde; dacă se repetă, reveniți
          peste câteva minute.
        </p>
      )}
      {digest && <p className="mt-3 text-xs text-slate-400">Cod eroare: {digest}</p>}
    </StatusPage>
  );
}
