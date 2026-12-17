import "server-only";
import fs from "node:fs";
import path from "node:path";

/** Small FiveCourt ball for the PDFs (read once; null if the file is missing). */
let cached: Buffer | null | undefined;
function mark() {
  if (cached === undefined) {
    try {
      cached = fs.readFileSync(path.join(process.cwd(), "public", "brand", "icons", "pdf-mark.png"));
    } catch {
      cached = null;
    }
  }
  return cached;
}

type Doc = PDFKit.PDFDocument;

/** Draws the ball (size × size) at x, y; returns the width used (0 when there is no image). */
export function drawBrandMark(doc: Doc, x: number, y: number, size: number) {
  const img = mark();
  if (!img) return 0;
  doc.image(img, x, y, { width: size, height: size });
  return size + 3;
}

let logoCached: Buffer | null | undefined;
/** The full FiveCourt logo (ball + wordmark), `height` tall, centred on cx; returns the width used (0 if missing). */
export function drawBrandLogo(doc: Doc, cx: number, y: number, height: number) {
  if (logoCached === undefined) {
    try {
      logoCached = fs.readFileSync(path.join(process.cwd(), "public", "brand", "fivecourt-logo-full.png"));
    } catch {
      logoCached = null;
    }
  }
  if (!logoCached) return 0;
  const width = (height * 1216) / 264;
  doc.image(logoCached, cx - width / 2, y, { width, height });
  return width;
}
