"use client";

import { useState, type ChangeEvent } from "react";
import { shrinkImage } from "@/lib/shrink-image";

/**
 * File input that shrinks the picture in the browser before the form is sent
 * (phones take 5–10 MB photos; the server accepts at most 800 KB).
 */
export function ImagePicker({
  name = "image",
  maxW = 1600,
  maxH = 1600,
  currentUrl,
  hint,
  required = false,
  previewClass = "h-32 w-full object-cover",
}: {
  name?: string;
  maxW?: number;
  maxH?: number;
  currentUrl?: string | null;
  hint?: string;
  required?: boolean;
  previewClass?: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);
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
    setNote("Se pregătește imaginea…");
    try {
      const small = await shrinkImage(file, maxW, maxH, "image", 0.82);
      const dt = new DataTransfer();
      dt.items.add(small);
      e.target.files = dt.files;
      setPreview(URL.createObjectURL(small));
      setNote(`Gata (${Math.max(1, Math.round(small.size / 1024))} KB).`);
    } catch {
      setNote("Imaginea nu a putut fi citită. Încercați un PNG sau JPG.");
      e.target.value = "";
      setPreview(null);
    }
  }

  const shown = preview ?? currentUrl;
  return (
    <div className="space-y-2">
      {shown && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt="" className={`rounded-xl border border-slate-200 bg-slate-50 ${previewClass}`} />
      )}
      <input
        type="file"
        name={name}
        accept="image/png,image/jpeg,image/webp"
        required={required}
        onChange={onPick}
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-navy"
      />
      {(note || hint) && <p className="text-xs text-slate-500">{note || hint}</p>}
    </div>
  );
}
