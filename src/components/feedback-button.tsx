"use client";

import { Bug, Lightbulb, MessageSquarePlus, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { sendFeedback, type FeedbackState } from "@/app/(app)/admin/feedback/actions";

/**
 * "Trimite feedback": a short message to the platform owner ("Ceva nu merge" / "Am o idee").
 * The page and the device (browser, screen) are attached automatically.
 * variant "side": a row in the computer sidebar; "icon": a button in the phone header.
 */
export function FeedbackButton({ variant }: { variant: "side" | "icon" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {variant === "side" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm text-slate-700 transition hover:bg-slate-100"
        >
          <MessageSquarePlus className="h-4 w-4 text-slate-400" aria-hidden /> Trimite feedback
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Trimite feedback"
          className="flex size-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
        >
          <MessageSquarePlus className="size-5" aria-hidden />
        </button>
      )}
      {/* on the page body: inside the sticky header the phone tab bar would cover it */}
      {open && createPortal(<FeedbackDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const [kind, setKind] = useState<"bug" | "idea">("bug");
  const [state, action, pending] = useActionState<FeedbackState, FormData>(sendFeedback, {});
  const text = useRef<HTMLTextAreaElement>(null);
  const [device] = useState(() =>
    typeof window === "undefined"
      ? ""
      : `${navigator.userAgent} · ecran ${window.innerWidth}×${window.innerHeight} · ${navigator.onLine ? "online" : "offline"}`,
  );

  useEffect(() => {
    text.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const choice = (value: "bug" | "idea", label: string, Icon: typeof Bug) => (
    <button
      type="button"
      onClick={() => setKind(value)}
      aria-pressed={kind === value}
      className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border text-sm font-semibold ${
        kind === value ? "border-court-orange bg-orange-50 text-brand-900" : "border-subtle text-slate-600 hover:bg-subtle-fill"
      }`}
    >
      <Icon className="size-4" aria-hidden /> {label}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Trimite feedback">
      <button type="button" aria-label="Închide" className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div
        className="relative w-full max-w-md rounded-t-2xl bg-surface p-4 shadow-2xl sm:rounded-2xl"
        style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="font-bold text-brand-900">Trimite feedback</p>
          <button type="button" onClick={onClose} aria-label="Închide" className="rounded-full p-2 text-slate-500 hover:bg-subtle-fill">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {state.ok ? (
          <div className="space-y-3">
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
              Mulțumim! Mesajul a ajuns la echipa FiveCourt{kind === "bug" ? " și ne uităm cât de repede putem." : "."}
            </p>
            <button type="button" onClick={onClose} className="min-h-11 w-full rounded-lg bg-brand-900 text-sm font-semibold text-white">
              Închide
            </button>
          </div>
        ) : (
          <form action={action} className="space-y-3">
            <div className="flex gap-2">
              {choice("bug", "Ceva nu merge", Bug)}
              {choice("idea", "Am o idee", Lightbulb)}
            </div>
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="page" value={pathname} />
            <input type="hidden" name="device" value={device} />
            <textarea
              ref={text}
              name="message"
              required
              minLength={3}
              maxLength={2000}
              rows={5}
              placeholder={
                kind === "bug"
                  ? "Ce încercați să faceți și ce s-a întâmplat? (ex.: „Nu pot salva lotul de 12”)"
                  : "Ce v-ar ușura munca sau ce ați vrea să vedeți pe FiveCourt?"
              }
              className="w-full rounded-lg border border-subtle p-3 text-sm focus:border-court-orange focus:outline-none"
            />
            <p className="text-xs text-slate-500">Atașăm automat pagina și tipul telefonului, ca să găsim problema mai ușor.</p>
            {state.error && <p className="text-sm text-red-700">{state.error}</p>}
            <button
              disabled={pending}
              className="min-h-11 w-full rounded-lg bg-court-orange-strong text-sm font-bold text-white hover:bg-court-orange-strong-hover disabled:opacity-60"
            >
              {pending ? "Se trimite…" : "Trimite"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
