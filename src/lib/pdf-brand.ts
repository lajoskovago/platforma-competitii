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
