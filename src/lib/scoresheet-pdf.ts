import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { APP_TAGLINE } from "@/lib/brand";
import { drawBrandLogo } from "@/lib/pdf-brand";
import { derive, sortEvents, sortPlayers, timeoutWindow, type Sheet, type SheetEvent, type SheetPlayer, type Side } from "@/lib/scoresheet";

const FONT = path.join(process.cwd(), "node_modules/dejavu-fonts-ttf/ttf/DejaVuSansCondensed.ttf");
const FONT_BOLD = path.join(process.cwd(), "node_modules/dejavu-fonts-ttf/ttf/DejaVuSansCondensed-Bold.ttf");

// FIBA: game details in black; 1st and 3rd quarter in red; 2nd, 4th and overtimes in blue
const BLACK = "#111111";
const RED = "#d11a1a";
const BLUE = "#1d4ed8";
const GREY = "#6b7280";
const LINE = "#9ca3af";
export const periodColor = (p: number) => (p === 1 || p === 3 ? RED : BLUE);

/** Fouls that count toward a game disqualification are circled on the sheet. */
const CIRCLED = new Set(["FL", "T1", "C", "B", "BD"]);
const FOUL_MARK: Record<string, string> = { T1: "T", T2: "T" };

export type SheetPdfInput = {
  sheet: Sheet;
  players: (SheetPlayer & { licence: string | null })[];
  events: SheetEvent[];
  info: {
    competition: string;
    category: string;
    stage: string;
    date: string;
    time: string;
    place: string;
    gameLabel: string;
  };
  officials: { label: string; name: string }[];
  /** names typed on the sheet (practice, regions without nominations): every position is printed */
  typedOfficials?: boolean;
  /** drawn signatures (PNG data URLs) by role: coach_home / coach_away / scorer / … / referee_3 */
  signatures: { role: string; name: string; image: string; signed_at: string }[];
  generatedAt: string;
};

export function renderScoresheetPdf(input: SheetPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 0, font: FONT });
    doc.registerFont("r", FONT);
    doc.registerFont("b", FONT_BOLD);
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    draw(doc, input);
    doc.end();
  });
}

type Doc = PDFKit.PDFDocument;

function text(doc: Doc, s: string, x: number, y: number, o: { w?: number; size?: number; bold?: boolean; color?: string; align?: "left" | "center" | "right" } = {}) {
  doc
    .font(o.bold ? "b" : "r")
    .fontSize(o.size ?? 7)
    .fillColor(o.color ?? BLACK)
    .text(s, x, y, { width: o.w, align: o.align ?? "left", lineBreak: false, ellipsis: o.w ? true : undefined });
}

function box(doc: Doc, x: number, y: number, w: number, h: number, color = LINE) {
  doc.lineWidth(0.5).rect(x, y, w, h).stroke(color);
}

function cross(doc: Doc, cx: number, cy: number, r: number, color: string) {
  doc.lineWidth(1).moveTo(cx - r, cy - r).lineTo(cx + r, cy + r).moveTo(cx + r, cy - r).lineTo(cx - r, cy + r).stroke(color);
}

function draw(doc: Doc, input: SheetPdfInput) {
  const { sheet, players, events, info } = input;
  const d = derive(events, players, sheet.period);
  const M = 18;
  const W = doc.page.width - 2 * M; // 559
  const official = (label: string) => input.officials.find((o) => o.label === label)?.name ?? "";

  // ---------- header ----------
  // title centred in the space left of the doctor's box, like FIBA's "OFFICIAL SCORESHEET"
  const DW = 230;
  text(doc, "FOAIE OFICIALĂ DE ARBITRAJ", M, M + 3, { size: 18, bold: true, w: W - DW - 8, align: "center" });
  if (sheet.is_practice) text(doc, "MECI DE TEST · fără valoare oficială", M, M + 26, { size: 7.5, bold: true, color: RED, w: W - DW - 8, align: "center" });
  doctorBox(doc, input, M + W - DW, M - 6, DW, 44);
  let y = M + 42;

  // game details, like the FIBA header: teams, then competition / date / time / referees
  const frameTop = y;
  const field = (label: string, value: string, x: number, yy: number, w: number, bold = false) => {
    text(doc, label, x + 3, yy + 3.5, { size: 6.5, color: GREY });
    const lw = doc.font("r").fontSize(6.5).widthOfString(label) + 6;
    text(doc, value, x + lw, yy + (bold ? 2 : 3), { size: bold ? 9 : 7.5, bold, w: w - lw - 4 });
    doc.lineWidth(0.4).moveTo(x + lw, yy + 12).lineTo(x + w - 4, yy + 12).stroke(LINE);
  };
  field("Echipa A:", sheet.home_name, M, y, W / 2, true);
  field("Echipa B:", sheet.away_name, M + W / 2, y, W / 2, true);
  y += 16;
  field("Competiția", `${info.competition} · ${info.category}`, M, y, W * 0.38);
  field("Data", info.date, M + W * 0.38, y, W * 0.15);
  field("Ora", info.time, M + W * 0.53, y, W * 0.11);
  field("Crew chief", official("Arbitru 1 (crew chief)"), M + W * 0.64, y, W * 0.36);
  y += 15;
  field("Etapa", info.stage || "—", M, y, W * 0.38);
  field("Locul", info.place || "—", M + W * 0.38, y, W * 0.26);
  field("Umpire 1", official("Arbitru 2 (umpire 1)"), M + W * 0.64, y, W * 0.18);
  field("Umpire 2", official("Arbitru 3 (umpire 2)"), M + W * 0.82, y, W * 0.18);
  y += 17;
  doc.lineWidth(1.2).rect(M, frameTop - 2, W, y - frameTop + 2).stroke(BLACK);
  y += 6;

  // ---------- teams + officials (left), running score + scores (right) ----------
  // FIBA layout: teams on the left, running score on the right, all in one frame;
  // below them officials (left) next to the scores (right), with matching heights
  const LW = 338;
  const top = y;
  const blockA = teamBlock(doc, input, d, "home", M, top, LW);
  const blockB = teamBlock(doc, input, d, "away", M, blockA, LW);

  const RX = M + LW;
  const RW = W - LW;
  runningScore(doc, sheet, events, new Map(players.map((p) => [p.id, p.jersey_number])), RX, top, RW, blockB);

  const bottomTop = blockB;
  const offEnd = officialsBox(doc, input, M, bottomTop, LW);
  const scoreEnd = scores(doc, sheet, d, RX, bottomTop, RW, offEnd);
  const end = Math.max(offEnd, scoreEnd);
  doc.lineWidth(1.6).rect(M, top, W, end - top).stroke(BLACK);
  doc.lineWidth(1.2).moveTo(RX, top).lineTo(RX, end).stroke(BLACK);

  // footer: FiveCourt logo and slogan in the middle, generation time on the right
  const fy = doc.page.height - 36;
  const logoH = 15;
  const logoW = drawBrandLogo(doc, M + W / 2, fy, logoH);
  text(doc, APP_TAGLINE, M, fy + logoH + 3, { size: 6.5, color: GREY, w: W, align: "center" });
  if (!logoW) text(doc, "FiveCourt", M, fy + 2, { size: 10, bold: true, w: W, align: "center" });
  text(doc, `Generat ${input.generatedAt}`, M, fy + logoH + 3, { size: 6, color: GREY, w: W, align: "right" });
}

/** A drawn signature fitted into a box, with the signing time in small grey text. */
function signature(doc: Doc, sig: SheetPdfInput["signatures"][number] | undefined, x: number, y: number, w: number, h: number) {
  if (!sig) return;
  try {
    const png = Buffer.from(sig.image.replace(/^data:image\/png;base64,/, ""), "base64");
    doc.image(png, x, y, { fit: [w - 24, h], align: "center", valign: "center" });
  } catch {
    text(doc, "semnat", x, y + h / 2 - 3, { size: 6, color: GREY, w: w - 24, align: "center" });
  }
  text(doc, fmtTime(sig.signed_at), x + w - 22, y + h - 7, { size: 5, color: GREY, w: 22, align: "right" });
}

/** Top right: the doctor present at the game — stamp (photographed, background removed) and signature. */
function doctorBox(doc: Doc, input: SheetPdfInput, x: number, y: number, w: number, h: number) {
  const { sheet } = input;
  doc.lineWidth(0.8).rect(x, y, w, h).stroke(BLACK);
  text(doc, "Medic:", x + 4, y + 3, { size: 6.5, bold: true });
  text(doc, sheet.doctor_name ?? "", x + 32, y + 3, { size: 7, w: w - 36 });
  const half = w / 2;
  doc.lineWidth(0.4).moveTo(x + half, y + 12).lineTo(x + half, y + h).stroke(LINE);
  text(doc, "Ștampila", x + 4, y + h - 8, { size: 5, color: GREY });
  text(doc, "Semnătura", x + half + 4, y + h - 8, { size: 5, color: GREY });
  if (sheet.doctor_stamp) {
    try {
      const png = Buffer.from(sheet.doctor_stamp.replace(/^data:image\/png;base64,/, ""), "base64");
      doc.image(png, x + 2, y + 11, { fit: [half - 4, h - 12], align: "center", valign: "center" });
    } catch {
      text(doc, "ștampilă", x + 4, y + h / 2, { size: 6, color: GREY });
    }
  }
  signature(doc, input.signatures.find((s) => s.role === "doctor"), x + half + 2, y + 12, half - 2, h - 13);
}

function teamBlock(doc: Doc, input: SheetPdfInput, d: ReturnType<typeof derive>, side: Side, x: number, y: number, w: number) {
  const { sheet, events } = input;
  const label = side === "home" ? "A" : "B";
  const team = side === "home" ? sheet.home_name : sheet.away_name;
  const start = y;
  text(doc, `Echipa ${label}:`, x + 4, y + 3, { size: 9, bold: true });
  text(doc, team, x + 52, y + 3, { size: 9, bold: true, w: w - 56 });
  y += 15;

  // time-outs: 1st half 2 · 2nd half 3 · overtimes 3, each with the minute in the period's colour
  const BW = 13;
  const BH = 11;
  text(doc, "Time-out", x + 4, y - 1, { size: 6.5, bold: true });
  const tos = events.filter((e) => e.kind === "timeout" && e.side === side).sort((a, b) => a.period - b.period || (a.minute ?? 0) - (b.minute ?? 0));
  const toRows: { label: string; boxes: number; filter: (e: SheetEvent) => boolean }[] = [
    { label: "R1", boxes: 2, filter: (e) => timeoutWindow(e.period).key === "h1" },
    { label: "R2", boxes: 3, filter: (e) => timeoutWindow(e.period).key === "h2" },
    { label: "Prel.", boxes: 3, filter: (e) => e.period > 4 },
  ];
  toRows.forEach((row, ri) => {
    const ry = y + 8 + ri * (BH + 1);
    text(doc, row.label, x + 4, ry + 2.5, { size: 6.5, bold: true });
    const list = tos.filter(row.filter);
    for (let i = 0; i < row.boxes; i++) {
      const bx = x + 26 + i * BW;
      box(doc, bx, ry, BW, BH, BLACK);
      const e = list[i];
      if (e) text(doc, e.minute ? String(e.minute) : "✓", bx, ry + 2, { w: BW, align: "center", size: 7, bold: true, color: periodColor(e.period) });
    }
  });

  // team fouls: Q1 Q2 / Q3 Q4 (overtimes count in the 4th), each foul crossed out in the period's colour
  const fx = x + 104;
  text(doc, "Greșeli de echipă", fx, y - 1, { size: 6.5, bold: true });
  for (let q = 1; q <= 4; q++) {
    const col = (q - 1) % 2;
    const row = Math.floor((q - 1) / 2);
    const qx = fx + col * 116;
    const qy = y + 8 + row * (BH + 3);
    text(doc, `S${q}`, qx, qy + 2.5, { size: 6.5, bold: true });
    const n = events.filter((e) => e.kind === "foul" && e.side === side && (q < 4 ? e.period === q : e.period >= 4)).length;
    for (let i = 0; i < 4; i++) {
      const bx = qx + 14 + i * BW;
      box(doc, bx, qy, BW, BH, BLACK);
      text(doc, String(i + 1), bx, qy + 2.5, { w: BW, align: "center", size: 5.5, color: GREY });
      if (i < n) cross(doc, bx + BW / 2, qy + BH / 2, 3.4, periodColor(q));
    }
  }
  y += 8 + 3 * (BH + 1) + 3;

  // players table
  const cols = [
    { t: "Licență", w: 50 },
    { t: "Jucători", w: 136 },
    { t: "Nr.", w: 20 },
    { t: "Intrat", w: 26 },
  ];
  const fw = (w - cols.reduce((a, c) => a + c.w, 0)) / 5;
  let cx = x;
  doc.rect(x, y, w, 15).fill("#f3f4f6");
  for (const c of cols) {
    text(doc, c.t, cx + 2, y + 5, { size: 6.5, bold: true, w: c.w - 4, align: c.w < 30 ? "center" : "left" });
    cx += c.w;
  }
  text(doc, "Greșeli", cx, y + 1, { size: 5.5, bold: true, w: 5 * fw, align: "center", color: GREY });
  for (let i = 0; i < 5; i++) text(doc, String(i + 1), cx + i * fw, y + 7.5, { size: 6, bold: true, w: fw, align: "center" });
  y += 15;

  const roster = sortPlayers(input.players.filter((p) => p.side === side));
  const RH = 13;
  for (let r = 0; r < 12; r++) {
    const p = roster[r];
    cx = x;
    for (const c of cols) {
      box(doc, cx, y, c.w, RH);
      cx += c.w;
    }
    for (let i = 0; i < 5; i++) box(doc, cx + i * fw, y, fw, RH);
    if (p) {
      text(doc, p.licence ?? "", x + 2, y + 4.2, { size: 6, w: 46 });
      text(doc, `${p.name}${p.is_captain ? " (CAP)" : ""}`, x + 52, y + 3.2, { size: 7.5, w: 132 });
      text(doc, p.jersey_number, x + 186, y + 3, { size: 8, bold: true, w: 20, align: "center" });
      // player in: starters a blue ✕ in a red circle; others a ✕ in the colour of the period they entered
      const ix = x + 206 + 13;
      const iy = y + RH / 2;
      if (p.is_starter) {
        cross(doc, ix, iy, 2.8, BLUE);
        doc.lineWidth(0.8).circle(ix, iy, 4.8).stroke(RED);
      } else if (p.entered_period) {
        cross(doc, ix, iy, 2.8, periodColor(p.entered_period));
      }
      const fouls = sortEvents(events.filter((e) => e.kind === "foul" && e.sheet_player_id === p.id));
      fouls.slice(0, 5).forEach((e, i) => foulMark(doc, e, cx + i * fw, y, fw, RH));
      const line = d.line.get(p.id);
      if (line?.out && line.out !== "5 greșeli") {
        // disqualified: "GD" in the remaining boxes
        for (let i = Math.min(fouls.length, 5); i < 5; i++) text(doc, "GD", cx + i * fw, y + 3, { w: fw, align: "center", size: 6, bold: true });
      }
    } else {
      // unused row struck through, as on paper
      doc.lineWidth(0.5).moveTo(x + 2, y + RH / 2).lineTo(x + w - 2, y + RH / 2).stroke("#d1d5db");
    }
    y += RH;
  }

  // coaches: the head coach's signature (the list and starting five) and fouls
  const sig = input.signatures.find((s) => s.role === `coach_${side}`);
  const nameW = 50 + 136 + 20 + 26;
  for (const [role, key] of [
    ["Antrenor", "coach"],
    ["Antrenor secund", "assistant"],
  ] as const) {
    const nameV = sheet[`${side}_${key}` as "home_coach"] ?? "";
    const h = key === "coach" ? 16 : RH;
    box(doc, x, y, nameW, h);
    text(doc, role, x + 2, y + 3.5, { size: 6, color: GREY });
    text(doc, nameV, x + 52, y + 3, { size: 7.5, w: key === "coach" ? 82 : 178 });
    if (key === "coach") signature(doc, sig, x + 136, y + 0.5, nameW - 136, h - 1);
    for (let i = 0; i < 3; i++) box(doc, x + nameW + i * fw, y, fw, h);
    if (key === "coach") {
      sortEvents(events.filter((e) => e.kind === "coach_foul" && e.side === side))
        .slice(0, 3)
        .forEach((e, i) => foulMark(doc, e, x + nameW + i * fw, y + 2, fw, RH));
      if (d.coach[side].out) text(doc, "GD", x + nameW + 3 * fw, y + 4, { size: 6.5, bold: true, w: 2 * fw, align: "center" });
    }
    y += h;
  }
  doc.lineWidth(1.2).rect(x, start, w, y - start).stroke(BLACK);
  return y;
}

function foulMark(doc: Doc, e: SheetEvent, x: number, y: number, w: number, h: number) {
  const color = periodColor(e.period);
  const code = FOUL_MARK[e.foul ?? ""] ?? e.foul ?? "";
  const cx = x + w / 2;
  text(doc, code, x, y + 3, { w: e.free_throws ? w - 5 : w, align: "center", size: 7, bold: true, color });
  if (e.free_throws) text(doc, String(e.free_throws), x + w - 7, y + 6.5, { size: 5, bold: true, color });
  if (CIRCLED.has(e.foul ?? "")) doc.lineWidth(0.7).circle(cx - (e.free_throws ? 2 : 0), y + h / 2, h / 2 - 1).stroke(color);
}

/** FIBA running score: 4 groups of [A no. | A score | B score | B no.], 40 rows each = 160. */
function runningScore(doc: Doc, sheet: Sheet, events: SheetEvent[], numbers: Map<string, string>, x: number, y: number, w: number, bottom: number): number {
  const frameTop = y;
  text(doc, "EVOLUȚIA SCORULUI", x, y + 3, { size: 11, bold: true, w, align: "center" });
  y += 17;
  const gw = w / 4;
  const cw = gw / 4;
  for (let g = 0; g < 4; g++) {
    const gx = x + g * gw;
    text(doc, "A", gx, y, { w: 2 * cw, align: "center", size: 7, bold: true });
    text(doc, "B", gx + 2 * cw, y, { w: 2 * cw, align: "center", size: 7, bold: true });
  }
  y += 10;
  doc.lineWidth(0.8).moveTo(x, y).lineTo(x + w, y).stroke(BLACK);
  // 40 rows filling the height of the two team blocks, as on the FIBA sheet
  const RH = (bottom - y) / 40;

  // what happens at each score number
  type Mark = { player: string; points: number; period: number };
  const marks: Record<Side, Map<number, Mark>> = { home: new Map(), away: new Map() };
  const totals = { home: 0, away: 0 };
  const periodEnd: Record<Side, Map<number, number>> = { home: new Map(), away: new Map() };
  for (const e of sortEvents(events)) {
    if (e.kind !== "score" || !e.points) continue;
    const side = e.side as Side;
    totals[side] += e.points;
    marks[side].set(totals[side], { player: e.sheet_player_id ?? "", points: e.points, period: e.period });
    periodEnd[side].set(e.period, totals[side]);
  }

  for (let g = 0; g < 4; g++) {
    const gx = x + g * gw;
    for (let r = 0; r < 40; r++) {
      const n = g * 40 + r + 1;
      const ry = y + r * RH;
      for (let i = 0; i < 4; i++) box(doc, gx + i * cw, ry, cw, RH, "#d1d5db");
      text(doc, String(n), gx + cw, ry + 3, { w: cw, align: "center", size: 5.5, color: GREY });
      text(doc, String(n), gx + 2 * cw, ry + 3, { w: cw, align: "center", size: 5.5, color: GREY });
      for (const side of ["home", "away"] as Side[]) {
        const m = marks[side].get(n);
        const numX = side === "home" ? gx + cw : gx + 2 * cw;
        const plX = side === "home" ? gx : gx + 3 * cw;
        if (m) {
          const color = periodColor(m.period);
          const nr = numbers.get(m.player) ?? "";
          text(doc, nr, plX, ry + 2.5, { w: cw, align: "center", size: 6.5, bold: true, color });
          if (m.points === 3) doc.lineWidth(0.7).circle(plX + cw / 2, ry + RH / 2, RH / 2 - 0.8).stroke(color);
          if (m.points === 1) doc.circle(numX + cw / 2, ry + RH / 2, 2.2).fill(color);
          else doc.lineWidth(1).moveTo(numX + 2, ry + RH - 1.5).lineTo(numX + cw - 2, ry + 1.5).stroke(color);
        }
        // end of a period: the score circled and underlined
        for (const [p, total] of periodEnd[side]) {
          if (total === n && (p < sheet.period || sheet.status === "ended")) {
            const color = periodColor(p);
            doc.lineWidth(0.8).circle(numX + cw / 2, ry + RH / 2, RH / 2 - 0.5).stroke(color);
            doc.lineWidth(1.2).moveTo(numX, ry + RH).lineTo(numX + cw, ry + RH).stroke(color);
          }
        }
      }
    }
  }
  doc.lineWidth(1.2).rect(x, frameTop, w, y + 40 * RH - frameTop).stroke(BLACK);
  for (let g = 1; g < 4; g++) doc.lineWidth(0.9).moveTo(x + g * gw, y).lineTo(x + g * gw, y + 40 * RH).stroke(BLACK);
  return y + 40 * RH;
}


/** FIBA bottom right: scores per quarter, then final score, end time and winner; stretched to `minEnd`. */
function scores(doc: Doc, sheet: Sheet, d: ReturnType<typeof derive>, x: number, y: number, w: number, minEnd: number) {
  const top = y;
  doc.lineWidth(1.2).moveTo(x, y).lineTo(x + w, y).stroke(BLACK);
  text(doc, "Scor", x + 5, y + 6, { size: 8, bold: true });
  y += 5;
  const rh = 13;
  const val = (label: string, v: string, vx: number, vy: number, color: string) => {
    text(doc, label, vx, vy + 3, { size: 6.5, bold: true });
    text(doc, v, vx + 9, vy + 1.5, { size: 8.5, bold: true, color, w: 40, align: "center" });
    doc.lineWidth(0.4).moveTo(vx + 9, vy + rh - 2).lineTo(vx + 49, vy + rh - 2).stroke(LINE);
  };
  for (let p = 1; p <= 4; p++) {
    const s = d.byPeriod.get(p) ?? { home: 0, away: 0 };
    text(doc, "Sfertul", x + 50, y + 3, { size: 6.5 });
    doc.lineWidth(0.6).circle(x + 86, y + rh / 2, 4.6).stroke(BLACK);
    text(doc, String(p), x + 81.4, y + 3.2, { size: 6, w: 9.2, align: "center" });
    val("A", String(s.home), x + 100, y, periodColor(p));
    val("B", String(s.away), x + 160, y, periodColor(p));
    y += rh;
  }
  const ot = { home: 0, away: 0 };
  for (let p = 5; p <= sheet.period; p++) {
    const s = d.byPeriod.get(p);
    if (s) {
      ot.home += s.home;
      ot.away += s.away;
    }
  }
  text(doc, "Prelungiri", x + 50, y + 3, { size: 6.5 });
  val("A", sheet.period > 4 ? String(ot.home) : "–", x + 100, y, BLUE);
  val("B", sheet.period > 4 ? String(ot.away) : "–", x + 160, y, BLUE);
  y += rh + 3;
  doc.lineWidth(1.2).moveTo(x, y).lineTo(x + w, y).stroke(BLACK);

  const ended = sheet.status === "ended";
  y += 2;
  text(doc, "Scor final:", x + 5, y + 4, { size: 8, bold: true });
  text(doc, "Echipa A", x + 62, y + 5, { size: 6.5 });
  text(doc, String(d.score.home), x + 92, y + 3, { size: 9, bold: true, w: 30, align: "center" });
  doc.lineWidth(0.4).moveTo(x + 92, y + 13).lineTo(x + 122, y + 13).stroke(LINE);
  text(doc, "Echipa B", x + 130, y + 5, { size: 6.5 });
  text(doc, String(d.score.away), x + 160, y + 3, { size: 9, bold: true, w: 30, align: "center" });
  doc.lineWidth(0.4).moveTo(x + 160, y + 13).lineTo(x + 190, y + 13).stroke(LINE);
  y += 17;
  text(doc, "Meci încheiat la (hh:mm)", x + 5, y + 3, { size: 6.5 });
  text(doc, sheet.ended_at ? fmtTime(sheet.ended_at) : "", x + 100, y + 1.5, { size: 8.5, bold: true });
  doc.lineWidth(0.4).moveTo(x + 98, y + 12).lineTo(x + w - 5, y + 12).stroke(LINE);
  y += 15;
  const winner = d.score.home === d.score.away ? "—" : d.score.home > d.score.away ? sheet.home_name : sheet.away_name;
  text(doc, "Echipa câștigătoare", x + 5, y + 3, { size: 6.5 });
  text(doc, ended ? winner : "meci neîncheiat", x + 100, y + 1.5, { size: 8.5, bold: true, w: w - 105 });
  doc.lineWidth(0.4).moveTo(x + 98, y + 12).lineTo(x + w - 5, y + 12).stroke(LINE);
  y += 17;
  return Math.max(y, minEnd, top);
}

/** Table officials and referees: name and signature on one line each, like the bottom of the FIBA sheet. */
function officialsBox(doc: Doc, input: SheetPdfInput, x: number, y: number, w: number) {
  const top = y;
  const all: [string, string, string][] = [
    ["Scorer", "Scorer", "scorer"],
    ["Asistent scorer", "Asistent scorer", "assistant_scorer"],
    ["Cronometror", "Cronometror", "timekeeper"],
    ['Operator 24"', 'Operator 24"', "shot_clock"],
    ["Crew chief", "Arbitru 1 (crew chief)", "referee_1"],
    ["Umpire 1", "Arbitru 2 (umpire 1)", "referee_2"],
    ["Umpire 2", "Arbitru 3 (umpire 2)", "referee_3"],
  ];
  // nominated games: only the nominated positions; typed sheets (practice, regions without nominations): all of them
  const typed = input.typedOfficials || input.sheet.is_practice;
  const rows = typed ? all : all.filter(([, key]) => input.officials.some((o) => o.label === key));
  const RH = 13.5;
  rows.forEach(([label, key, role], i) => {
    if (i > 0 && role.startsWith("referee") && !rows[i - 1][2].startsWith("referee")) {
      doc.lineWidth(1).moveTo(x, y + 1).lineTo(x + w, y + 1).stroke(BLACK);
      y += 3;
    }
    text(doc, `${label}:`, x + 4, y + 4, { size: 7, bold: true });
    // the nominated / typed official; on practice sheets without a typed name, whoever signed
    const sig = input.signatures.find((s) => s.role === role);
    const name = input.officials.find((o) => o.label === key)?.name || (input.sheet.is_practice ? sig?.name : "");
    text(doc, name ?? "", x + 72, y + 4, { size: 7.5, w: 120 });
    doc.lineWidth(0.4).moveTo(x + 72, y + RH - 2).lineTo(x + 192, y + RH - 2).stroke(LINE);
    doc.lineWidth(0.4).moveTo(x + 198, y + RH - 2).lineTo(x + w - 4, y + RH - 2).stroke(LINE);
    signature(doc, sig, x + 198, y, w - 202, RH - 1);
    y += RH;
  });
  y += 2;
  text(doc, "Semnătura căpitanului în caz de contestație:", x + 4, y + 3, { size: 6, color: GREY });
  doc.lineWidth(0.4).moveTo(x + 150, y + 10).lineTo(x + w - 4, y + 10).stroke(LINE);
  y += 14;
  void top;
  return y;
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" });
}
