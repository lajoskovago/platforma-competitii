"use client";

import { useState } from "react";
import { Field, inputClass } from "@/components/ui";
import { PhotoFileInput } from "@/components/photo-file-input";
import { readEidQr } from "@/lib/eid-qr";

/**
 * The licence document plus the FRB eID link: when a picture of the card is chosen, its QR code is
 * read on the device and the link filled in. The link can also be pasted by hand.
 */
export function LicenceUploadFields({ hasFile, eidUrl }: { hasFile: boolean; eidUrl: string | null }) {
  const [url, setUrl] = useState(eidUrl ?? "");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const onPicked = async (file: File) => {
    setNote(null);
    if (!file.type.startsWith("image/")) return;
    let found: string | null = null;
    try {
      found = await readEidQr(file);
    } catch (e) {
      console.error("QR", e);
    }
    if (found) {
      setUrl(found);
      setNote({ ok: true, text: "Codul QR al cardului FRB eID a fost citit." });
    } else {
      setNote({ ok: false, text: "Nu am găsit codul QR pe poză. Puteți lipi linkul de mână." });
    }
  };

  return (
    <>
      <Field
        label={hasFile ? "Înlocuiește documentul (opțional)" : "Documentul legitimației"}
        hint="PDF sau poză (JPG, PNG, WebP). Pozele se micșorează automat; PDF cel mult 5 MB"
      >
        <PhotoFileInput
          name="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onPicked={onPicked}
          className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:font-semibold"
        />
      </Field>
      <Field label="Link FRB eID" hint="Se completează singur din codul QR al cardului; sau lipiți linkul get.yourpass.eu">
        <input
          name="frb_eid_url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          inputMode="url"
          autoComplete="off"
          placeholder="https://get.yourpass.eu/…"
          className={inputClass}
        />
        {note && <span className={`mt-1 block text-xs ${note.ok ? "text-emerald-700" : "text-amber-700"}`}>{note.text}</span>}
      </Field>
    </>
  );
}
