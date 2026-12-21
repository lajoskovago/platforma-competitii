"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { shrinkImage } from "@/lib/shrink-image";
import { photosUploaded, uploadClubPhoto } from "./actions";

/** Pick many photos at once; each is shrunk on the phone and sent on its own, with progress. */
export function PhotoUploader({ clubId, albumId, room }: { clubId: string; albumId: string; room: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);

  async function onPick(files: FileList | null) {
    if (!files?.length || busy) return;
    const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, Math.max(0, room));
    if (!list.length) return setErrors([room <= 0 ? "Nu mai este loc pentru poze." : "Alegeți imagini (JPG, PNG sau WebP)."]);
    setBusy(true);
    setDone(0);
    setTotal(list.length);
    setErrors([]);
    const errs: string[] = [];
    for (const file of list) {
      try {
        const small = await shrinkImage(file, 1600, 1600, "photo", 0.8);
        const bitmap = await createImageBitmap(small);
        const fd = new FormData();
        fd.set("club_id", clubId);
        fd.set("album_id", albumId);
        fd.set("image", small);
        fd.set("width", String(bitmap.width));
        fd.set("height", String(bitmap.height));
        bitmap.close();
        const res = await uploadClubPhoto(fd);
        if (res.error) {
          errs.push(`${file.name}: ${res.error}`);
          if (res.error.includes("cât încape")) break;
        }
      } catch {
        errs.push(`${file.name}: nu a putut fi citită.`);
      }
      setDone((d) => d + 1);
    }
    if (files.length > list.length) errs.push(`Au fost încărcate doar ${list.length} poze: atât mai încape.`);
    setErrors(errs);
    setBusy(false);
    await photosUploaded(clubId);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <label
        className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed px-4 py-3 text-sm font-semibold ${
          busy || room <= 0 ? "cursor-not-allowed border-slate-200 text-slate-400" : "border-brand-300 text-brand-800 hover:bg-brand-50"
        }`}
      >
        <input
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          disabled={busy || room <= 0}
          className="sr-only"
          onChange={(e) => {
            void onPick(e.target.files);
            e.target.value = "";
          }}
        />
        {busy ? `Se încarcă ${done}/${total}…` : room <= 0 ? "Nu mai este loc pentru poze" : "📷 Adaugă poze (puteți alege mai multe)"}
      </label>
      {busy && (
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-court-orange transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
      )}
      {errors.length > 0 && (
        <ul className="space-y-0.5 text-xs text-red-700">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
