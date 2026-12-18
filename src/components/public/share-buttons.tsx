"use client";

import { useEffect, useState } from "react";
import { SHARE_FOOTER } from "@/lib/brand";

const btn =
  "inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-sm transition active:scale-[0.98]";

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.2 8.2 0 0 1 8.24 8.25c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.15.16-.25.25-.42.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.42h-.48a.92.92 0 0 0-.66.31c-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.29Z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current">
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.1 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
    </svg>
  );
}

/**
 * Share a page: WhatsApp (with a ready message), Facebook, copy link, and the phone's own
 * share menu where available. `text` is the WhatsApp message (the link is added to it).
 */
export function ShareButtons({
  url,
  title,
  text,
  facebook = true,
  whatsappLabel = "WhatsApp",
}: {
  url: string;
  title: string;
  text?: string;
  facebook?: boolean;
  whatsappLabel?: string;
}) {
  const [native, setNative] = useState(false);
  const [copied, setCopied] = useState(false);
  // the share menu exists only in some browsers (mostly phones): decided after hydration
  // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection, once
  useEffect(() => setNative(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);

  const message = `${text ?? title}\n\n${url}\n\n${SHARE_FOOTER}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copiați linkul:", url);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noreferrer"
        data-umami-event="Distribuire"
        data-umami-event-canal="whatsapp"
        className={`${btn} bg-[#25D366] text-white hover:brightness-95`}
      >
        <WhatsAppIcon /> {whatsappLabel}
      </a>
      {facebook && (
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noreferrer"
          data-umami-event="Distribuire"
          data-umami-event-canal="facebook"
          className={`${btn} bg-[#1877F2] text-white hover:brightness-95`}
        >
          <FacebookIcon /> Facebook
        </a>
      )}
      <button type="button" onClick={copy} data-umami-event="Distribuire" data-umami-event-canal="link" className={`${btn} border border-subtle bg-surface text-navy hover:bg-subtle-fill`}>
        {copied ? "✓ Copiat" : "🔗 Copiază linkul"}
      </button>
      {native && (
        <button
          type="button"
          onClick={() => navigator.share({ title, text: `${text ?? title}\n\n${SHARE_FOOTER}`, url }).catch(() => {})}
          data-umami-event="Distribuire"
          data-umami-event-canal="telefon"
          className={`${btn} border border-subtle bg-surface text-navy hover:bg-subtle-fill`}
        >
          ↗ Distribuie…
        </button>
      )}
    </div>
  );
}

/** One WhatsApp button with a ready message (e.g. a group's program). */
export function WhatsAppShare({ text, label }: { text: string; label: string }) {
  return (
    <a
      href={`https://wa.me/?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noreferrer"
      className={`${btn} bg-[#25D366] text-white hover:brightness-95`}
    >
      <WhatsAppIcon /> {label}
    </a>
  );
}
