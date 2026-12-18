import { CalendarPlus } from "lucide-react";

/**
 * "Add to calendar": a subscription to the team's games, so new games and changes of
 * time or venue reach the phone's calendar on their own.
 */
export function CalendarButton({ feedUrl }: { feedUrl: string }) {
  const webcal = feedUrl.replace(/^https?:/, "webcal:");
  const google = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
  return (
    <details className="group relative">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20 [&::-webkit-details-marker]:hidden">
        <CalendarPlus aria-hidden className="size-4" />
        Adaugă în calendar
      </summary>
      <div className="absolute left-0 z-20 mt-2 w-72 rounded-xl border border-subtle bg-surface p-2 text-sm text-brand-900 shadow-xl">
        <a href={google} target="_blank" rel="noreferrer" data-umami-event="Calendar" data-umami-event-tip="google" className="block rounded-lg px-3 py-2.5 font-semibold hover:bg-subtle-fill">
          Google Calendar <span className="block text-xs font-normal text-slate-500">Android și calculator</span>
        </a>
        <a href={webcal} data-umami-event="Calendar" data-umami-event-tip="telefon" className="block rounded-lg px-3 py-2.5 font-semibold hover:bg-subtle-fill">
          iPhone, Mac, Outlook <span className="block text-xs font-normal text-slate-500">Calendarul telefonului</span>
        </a>
        <p className="px-3 pt-1 pb-2 text-xs text-slate-500">
          Meciurile noi și schimbările de oră sau sală apar singure în calendar.
        </p>
      </div>
    </details>
  );
}
