"use client";

import { useActionState, useState } from "react";
import { reportClubPost } from "./actions";

/** "Raportează" link that opens a short form (inappropriate post, wrong info, privacy). */
export function ReportForm({ postId }: { postId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(reportClubPost, {});
  if (state.ok) return <p className="text-sm text-emerald-700">{state.ok}</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs text-slate-500 underline hover:text-slate-800">
        🚩 Raportează postarea
      </button>
    );
  return (
    <form action={action} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <input type="hidden" name="post_id" value={postId} />
      <label className="block text-sm font-medium text-slate-700">
        Ce nu este în regulă?
        <textarea
          name="reason"
          required
          minLength={3}
          maxLength={1000}
          rows={3}
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base"
          placeholder="ex. apare un copil fără acordul părinților, informații greșite, limbaj nepotrivit"
        />
      </label>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="min-h-10 rounded-lg bg-navy px-4 text-sm font-bold text-white disabled:opacity-60">
          {pending ? "Se trimite…" : "Trimite"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-10 rounded-lg px-3 text-sm text-slate-600">
          Renunță
        </button>
      </div>
    </form>
  );
}
