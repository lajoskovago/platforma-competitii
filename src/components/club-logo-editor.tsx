"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { removeClubLogo, uploadClubLogo } from "@/app/(app)/club/logo-actions";

const MAX_SIDE = 256;

/** Fit the logo in 256×256, keep transparency (WebP, PNG as fallback). */
async function shrinkLogo(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.9));
  let blob = await toBlob("image/webp");
  let ext = "webp";
  if (!blob || blob.type !== "image/webp") {
    blob = await toBlob("image/png");
    ext = "png";
  }
  if (!blob) throw new Error("blob");
  return new File([blob], `logo.${ext}`, { type: blob.type, lastModified: Date.now() });
}

/** Upload / replace / remove a club's logo, with a preview of how it looks on the site. */
export function ClubLogoEditor({ clubId, clubName, logoUrl }: { clubId: string; clubName: string; logoUrl: string | null }) {
  const input = useRef<HTMLInputElement>(null);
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
      const small = await shrinkLogo(file);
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

  const shown = preview ?? logoUrl;
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="flex items-center gap-3">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt={`Logo ${clubName}`} className="h-full w-full object-contain" />
          ) : (
            <span className="text-center text-[11px] leading-tight text-slate-400">fără logo</span>
          )}
        </span>
        {shown && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white p-0.5" title="Așa apare lângă numele echipei">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shown} alt="" className="h-full w-full object-contain" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <ActionForm action={uploadClubLogo} className="space-y-2" resetOnSuccess>
          <input type="hidden" name="club_id" value={clubId} />
          <input
            ref={input}
            type="file"
            name="logo"
            accept="image/png,image/jpeg,image/webp"
            required
            onChange={onPick}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-navy"
          />
          {note && <p className="text-xs text-slate-500">{note}</p>}
          <p className="text-xs text-slate-500">
            Cel mai bine: PNG cu fundal transparent, pătrat. Îl micșorăm automat. Apare pe site lângă numele echipelor clubului.
          </p>
          <SubmitButton disabled={busy || !preview}>{logoUrl ? "Înlocuiește logo-ul" : "Salvează logo-ul"}</SubmitButton>
        </ActionForm>
        {logoUrl && !preview && (
          <ActionForm action={removeClubLogo} className="" confirm="Ștergeți logo-ul clubului?">
            <input type="hidden" name="club_id" value={clubId} />
            <button type="submit" className="text-xs font-semibold text-red-700 hover:underline">
              Șterge logo-ul
            </button>
          </ActionForm>
        )}
      </div>
    </div>
  );
}
