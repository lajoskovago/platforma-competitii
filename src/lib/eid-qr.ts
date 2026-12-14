import jsQR from "jsqr";

const EID_URL = /^https:\/\/get\.yourpass\.eu\/[0-9a-fA-F-]{36}$/;

/** Clean up a pasted / scanned FRB eID link; null when it is not one. */
export function normaliseEidUrl(raw: string): string | null {
  const u = raw.trim().replace(/[?#].*$/, "").replace(/\/+$/, "");
  return EID_URL.test(u) ? u : null;
}

/** Read the FRB eID link from the QR code on a picture of the card (in the browser). */
export async function readEidQr(file: Blob): Promise<string | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  try {
    // try a few sizes: small QR codes need detail, big photos are slow at full size
    for (const side of [1600, 1000, 2400, 700]) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const w = Math.round(bitmap.width * scale);
      const h = Math.round(bitmap.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);
      const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "attemptBoth" });
      const url = code?.data ? normaliseEidUrl(code.data) : null;
      if (url) return url;
      if (scale === 1 && side >= Math.max(bitmap.width, bitmap.height)) break;
    }
    return null;
  } finally {
    bitmap.close();
  }
}
