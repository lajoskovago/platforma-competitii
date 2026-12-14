"use client";

import { useRef, useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { setSheetDoctor } from "../../actions";

const MAX_SIDE = 1400; // working size of the photo
const OUT_SIDE = 560; // size of the saved stamp
const BLOCK = 24; // block size for the local paper brightness

/**
 * Photograph the doctor's stamp on a white page: the paper becomes transparent (also under uneven
 * light), the ink keeps its colour, and the picture is cropped around the stamp.
 */
export function StampCapture({ sheetId }: { sheetId: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [stamp, setStamp] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setProblem("");
    setStamp("");
    try {
      setStamp(await cleanStamp(file));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Fotografia nu a putut fi citită.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="mt-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      {!stamp && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="min-h-11 w-full rounded-lg border border-dashed border-slate-400 bg-white px-4 text-sm font-semibold text-slate-700"
        >
          {busy ? "Se prelucrează fotografia…" : "📷 Fotografiază ștampila"}
        </button>
      )}
      {problem && <p className="mt-2 text-sm text-red-700">{problem}</p>}
      {stamp && (
        <ActionForm action={setSheetDoctor} className="space-y-2">
          <input type="hidden" name="sheet_id" value={sheetId} />
          <input type="hidden" name="stamp" value={stamp} />
          <div
            className="flex justify-center rounded-lg border border-slate-200 p-3"
            style={{ backgroundImage: "repeating-conic-gradient(#f1f5f9 0% 25%, #fff 0% 50%)", backgroundSize: "16px 16px" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
            <img src={stamp} alt="Ștampila prelucrată" className="max-h-40 object-contain" />
          </div>
          <p className="text-xs text-slate-500">
            Fundalul a fost eliminat. Dacă ștampila nu se vede clar, refaceți poza: hârtie albă, lumină bună, telefonul drept
            deasupra ștampilei.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="min-h-11 flex-1 rounded-lg bg-slate-100 px-3 text-sm font-semibold text-slate-700"
            >
              Refă poza
            </button>
            <div className="flex-1">
              <SubmitButton>Salvează ștampila</SubmitButton>
            </div>
          </div>
        </ActionForm>
      )}
    </div>
  );
}

async function cleanStamp(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const ctx = work.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;

  // local paper colour: the brightest pixels of each block, spread to the neighbours (ink-heavy blocks)
  const bw = Math.ceil(w / BLOCK);
  const bh = Math.ceil(h / BLOCK);
  const blockLum = new Float32Array(bw * bh);
  const blockRgb = new Float32Array(bw * bh * 3);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let best = -1;
      let br = 255, bg = 255, bb = 255;
      for (let y = by * BLOCK; y < Math.min(h, (by + 1) * BLOCK); y += 2) {
        for (let x = bx * BLOCK; x < Math.min(w, (bx + 1) * BLOCK); x += 2) {
          const i = (y * w + x) * 4;
          const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          if (l > best) {
            best = l;
            br = px[i];
            bg = px[i + 1];
            bb = px[i + 2];
          }
        }
      }
      const k = by * bw + bx;
      blockLum[k] = best;
      blockRgb[k * 3] = br;
      blockRgb[k * 3 + 1] = bg;
      blockRgb[k * 3 + 2] = bb;
    }
  }
  const paperLum = new Float32Array(bw * bh);
  const paperIdx = new Int32Array(bw * bh);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let best = -1;
      let idx = by * bw + bx;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const x = bx + dx;
          const y = by + dy;
          if (x < 0 || y < 0 || x >= bw || y >= bh) continue;
          const k = y * bw + x;
          if (blockLum[k] > best) {
            best = blockLum[k];
            idx = k;
          }
        }
      }
      paperLum[by * bw + bx] = best;
      paperIdx[by * bw + bx] = idx;
    }
  }

  // ink: how much darker than the paper; its colour is recovered from the mix with the paper
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const k = Math.floor(y / BLOCK) * bw + Math.floor(x / BLOCK);
      const paper = Math.max(paperLum[k], 60);
      const p = paperIdx[k] * 3;
      const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      const dark = (paper - l) / paper; // 0 = paper, 1 = black
      const a = Math.min(1, Math.max(0, (dark - 0.12) / 0.4));
      if (a <= 0) {
        px[i + 3] = 0;
        continue;
      }
      for (let c = 0; c < 3; c++) {
        const ink = (px[i + c] - (1 - a) * blockRgb[p + c]) / a;
        px[i + c] = Math.max(0, Math.min(255, ink * 0.85)); // a little darker, like fresh ink
      }
      px[i + 3] = Math.round(a * 255);
      if (a > 0.35) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0 || (maxX - minX) * (maxY - minY) < 400) {
    throw new Error("Nu am găsit ștampila în fotografie. Refaceți poza mai aproape, pe hârtie albă.");
  }
  ctx.putImageData(img, 0, 0);

  const pad = 8;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  for (const side of [OUT_SIDE, 420, 320]) {
    const s = Math.min(1, side / Math.max(cw, ch));
    const out = document.createElement("canvas");
    out.width = Math.round(cw * s);
    out.height = Math.round(ch * s);
    out.getContext("2d")!.drawImage(work, minX, minY, cw, ch, 0, 0, out.width, out.height);
    const url = out.toDataURL("image/png");
    if (url.length < 380_000) return url;
  }
  throw new Error("Imaginea ștampilei este prea mare. Refaceți poza doar cu ștampila.");
}
