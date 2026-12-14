"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const mb = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/**
 * Shrink a photo in the browser: longest side at most `maxSide` px, saved as JPEG.
 * Returns null when it would not help (already small) or the browser cannot do it.
 */
async function shrink(file: File, maxSide: number, quality: number): Promise<File | null> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= 400 * 1024) {
    bitmap.close();
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // JPEG has no transparency: a white background instead of black
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob || blob.size >= file.size) return null;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
}

/**
 * File input that shrinks photos (JPG, PNG, WebP) on the device before they are uploaded,
 * so a 4 MB phone photo becomes a few hundred KB. Other files (e.g. PDF) are left as they are.
 * The form cannot be submitted while a photo is being shrunk.
 */
export function PhotoFileInput({
  name,
  accept,
  className,
  maxSide = 1600,
  quality = 0.8,
  onPicked,
}: {
  name: string;
  accept: string;
  className?: string;
  maxSide?: number;
  quality?: number;
  /** called with the original file, before it is shrunk (e.g. to read a QR code) */
  onPicked?: (file: File) => void;
}) {
  const [note, setNote] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  // the form is reset after a successful upload: the note no longer applies
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const clear = () => setNote("");
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);

  const onChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    setNote("");
    if (file) onPicked?.(file);
    if (!file || !PHOTO_TYPES.has(file.type)) return;
    input.setCustomValidity("Se micșorează fotografia, așteptați o clipă…");
    setNote("Se micșorează fotografia…");
    try {
      const small = await shrink(file, maxSide, quality);
      if (small) {
        const dt = new DataTransfer();
        dt.items.add(small);
        input.files = dt.files;
        setNote(`Fotografia a fost micșorată: ${mb(file.size)} → ${mb(small.size)}`);
      } else {
        setNote("");
      }
    } catch {
      // the browser could not read it: upload the original, the server checks the size
      setNote("");
    } finally {
      input.setCustomValidity("");
    }
  };

  return (
    <>
      <input ref={ref} name={name} type="file" accept={accept} onChange={onChange} className={className} />
      {note && <span className="mt-1 block text-xs text-emerald-700">{note}</span>}
    </>
  );
}
