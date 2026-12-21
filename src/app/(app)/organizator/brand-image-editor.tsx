"use client";

import { useState, type ChangeEvent, type ReactNode } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import type { ActionState } from "@/lib/action-state";
import { shrinkImage } from "@/lib/shrink-image";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/**
 * Upload / replace / remove one branding picture (logo, wide banner or sponsor logo).
 * The browser shrinks it first, so uploads stay small on the free storage plan.
 */
export function BrandImageEditor({
  action,
  removeAction,
  fields,
  currentUrl,
  maxW,
  maxH,
  hint,
  wide = false,
  submitLabel,
  children,
}: {
  action: Action;
  removeAction?: Action;
  fields: Record<string, string>;
  currentUrl: string | null;
  maxW: number;
  maxH: number;
  hint: string;
  wide?: boolean;
  submitLabel?: string;
  children?: ReactNode;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setNote("");
    if (!file) return setPreview(null);
    if (!file.type.startsWith("image/")) {
      setNote("Alegeți o imagine (PNG, JPG sau WebP).");
      e.target.value = "";
      return;
    }
    setBusy(true);
    try {
      const small = await shrinkImage(file, maxW, maxH);
      const dt = new DataTransfer();
      dt.items.add(small);
      e.target.files = dt.files;
      setPreview(URL.createObjectURL(small));
      setNote(`Gata de salvat (${Math.max(1, Math.round(small.size / 1024))} KB).`);
    } catch {
      setNote("Imaginea nu a putut fi citită. Încercați un PNG sau JPG.");
      e.target.value = "";
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  const shown = preview ?? currentUrl;
  const hidden = Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
  return (
    <div className="space-y-2">
      <div
        className={`flex items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white ${
          wide ? "aspect-[4/1] w-full" : "h-20 w-20 p-1.5"
        }`}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className={wide ? "h-full w-full object-cover" : "h-full w-full object-contain"} />
        ) : (
          <span className="text-center text-[11px] leading-tight text-slate-400">fără imagine</span>
        )}
      </div>
      <ActionForm action={action} className="space-y-2" resetOnSuccess>
        {hidden}
        {children}
        <input
          type="file"
          name="image"
          accept="image/png,image/jpeg,image/webp"
          required
          onChange={onPick}
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-navy"
        />
        {note && <p className="text-xs text-slate-500">{note}</p>}
        <p className="text-xs text-slate-500">{hint}</p>
        <SubmitButton disabled={busy || !preview}>{submitLabel ?? (currentUrl ? "Înlocuiește" : "Salvează")}</SubmitButton>
      </ActionForm>
      {removeAction && currentUrl && !preview && (
        <ActionForm action={removeAction} className="" confirm="Ștergeți imaginea?">
          {hidden}
          <button type="submit" className="text-xs font-semibold text-red-700 hover:underline">
            Șterge imaginea
          </button>
        </ActionForm>
      )}
    </div>
  );
}
