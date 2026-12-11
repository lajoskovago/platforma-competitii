import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { APP_NAME } from "@/lib/brand";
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

  // ---------- header ----------
  text(doc, "FOAIE DE JOC", M, M, { size: 14, bold: true });
  text(doc, `${APP_NAME}${sheet.is_practice ? " · MECI DE TEST" : ""}`, M, M + 3, { w: W, align: "right", size: 7, color: GREY });
  let y = M + 22;
  const info1: [string, string][] = [
    ["Echipa A", sheet.home_name],
    ["Echipa B", sheet.away_name],
  ];
  const half = W / 2;
  info1.forEach(([l, v], i) => {
    box(doc, M + i * half, y, half, 16);
    text(doc, l, M + i * half + 3, y + 2, { size: 6, color: GREY });
    text(doc, v, M + i * half + 40, y + 3.5, { size: 9, bold: true, w: half - 44 });
  });
  y += 16;
  const info2: [string, string, number][] = [
    ["Competiția", `${info.competition} · ${info.category}`, 0.34],
    ["Etapa", info.stage || "—", 0.22],
    ["Data", info.date, 0.13],
    ["Ora", info.time, 0.07],
    ["Locul", info.place || "—", 0.24],
  ];
  let x = M;
  for (const [l, v, f] of info2) {
    box(doc, x, y, W * f, 18);
    text(doc, l, x + 3, y + 1.5, { size: 5.5, color: GREY });
    text(doc, v, x + 3, y + 8.5, { size: 7, w: W * f - 6 });
    x += W * f;
  }
  y += 18;
  const refs = ["Arbitru 1 (crew chief)", "Arbitru 2 (umpire 1)", "Arbitru 3 (umpire 2)"].map(
    (l) => input.officials.find((o) => o.label === l)?.name ?? "—",
  );
  ["Crew chief", "Umpire 1", "Umpire 2"].forEach((l, i) => {
    box(doc, M + (i * W) / 3, y, W / 3, 16);
    text(doc, l, M + (i * W) / 3 + 3, y + 1.5, { size: 5.5, color: GREY });
    text(doc, refs[i], M + (i * W) / 3 + 3, y + 7.5, { size: 7, w: W / 3 - 6 });
  });
  y += 22;

  // ---------- teams (left) and running score (right) ----------
  const LW = 362;
  const top = y;
  const blockA = teamBlock(doc, input, d, "home", M, top, LW);
  const blockB = teamBlock(doc, input, d, "away", M, blockA + 6, LW);
  const runEnd = runningScore(doc, sheet, events, new Map(players.map((p) => [p.id, p.jersey_number])), M + LW + 6, top, W - LW - 6);

  // ---------- bottom: scores and officials ----------
  const by = Math.max(blockB, runEnd) + 14;
  scores(doc, sheet, d, M, by, 250);
  officialsBox(doc, input, M + 258, by, W - 258);

  // legend
  const ly = doc.page.height - M - 20;
  doc.lineWidth(0.5).moveTo(M, ly - 4).lineTo(M + W, ly - 4).stroke(LINE);
  text(doc, "Sfertul 1 și 3: roșu · Sfertul 2, 4 și prelungirile: albastru · ", M, ly, { size: 6, color: GREY });
  text(
    doc,
    "Scor: / coș 2 puncte · ● aruncare liberă · nr. încercuit = coș 3 puncte · Greșeli: cifra mică = aruncări libere, încercuit = contează la descalificare (FL, T cat. 1, C, B, BD)",
    M,
    ly + 8,
    { size: 6, color: GREY, w: W },
  );
  text(doc, `Generat ${input.generatedAt}`, M, ly, { size: 6, color: GREY, w: W, align: "right" });
}

function teamBlock(doc: Doc, input: SheetPdfInput, d: ReturnType<typeof derive>, side: Side, x: number, y: number, w: number) {
  const { sheet, events } = input;
  const label = side === "home" ? "A" : "B";
  const team = side === "home" ? sheet.home_name : sheet.away_name;
  doc.rect(x, y, w, 14).fill("#e5e7eb");
  text(doc, `Echipa ${label}: ${team}`, x + 4, y + 3, { size: 8, bold: true, w: w - 8 });
  y += 16;

  // time-outs: 2 (1st half) · 3 (2nd half) · 3 (overtimes); the minute, in the period's colour
  text(doc, "Time-out", x, y + 2, { size: 6.5, bold: true });
  const tos = events.filter((e) => e.kind === "timeout" && e.side === side).sort((a, b) => a.period - b.period || (a.minute ?? 0) - (b.minute ?? 0));
  const groups: { boxes: number; filter: (e: SheetEvent) => boolean }[] = [
    { boxes: 2, filter: (e) => timeoutWindow(e.period).key === "h1" },
    { boxes: 3, filter: (e) => timeoutWindow(e.period).key === "h2" },
    { boxes: 3, filter: (e) => e.period > 4 },
  ];
  let bx = x + 36;
  for (const g of groups) {
    const list = tos.filter(g.filter);
    for (let i = 0; i < g.boxes; i++) {
      box(doc, bx, y, 14, 11);
      const e = list[i];
      if (e) text(doc, e.minute ? String(e.minute) : "✓", bx, y + 2, { w: 14, align: "center", size: 7, bold: true, color: periodColor(e.period) });
      bx += 14;
    }
    bx += 6;
  }

  // team fouls per quarter (overtimes count in the 4th)
  let fx = x + 170;
  text(doc, "Gr. echipă", fx, y + 2, { size: 6.5, bold: true });
  fx += 38;
  for (let q = 1; q <= 4; q++) {
    const n = events.filter((e) => e.kind === "foul" && e.side === side && (q < 4 ? e.period === q : e.period >= 4)).length;
    text(doc, `S${q}`, fx, y + 2.5, { size: 5.5, color: GREY });
    for (let i = 0; i < 4; i++) {
      const cx = fx + 8 + i * 6.5;
      box(doc, cx, y, 6.5, 11);
      text(doc, String(i + 1), cx, y + 2.5, { w: 6.5, align: "center", size: 5, color: GREY });
      if (i < n) cross(doc, cx + 3.25, y + 5.5, 2.6, periodColor(q));
    }
    fx += 38;
  }
  y += 14;

  // players table
  const cols = [
    { t: "Licență", w: 54 },
    { t: "Jucător", w: 150 },
    { t: "Nr.", w: 22 },
    { t: "Intrat", w: 26 },
  ];
  const fw = (w - cols.reduce((a, c) => a + c.w, 0)) / 5;
  let cx = x;
  doc.rect(x, y, w, 11).fill("#f3f4f6");
  for (const c of cols) {
    text(doc, c.t, cx + 2, y + 2.5, { size: 6, bold: true, w: c.w - 4 });
    cx += c.w;
  }
  for (let i = 0; i < 5; i++) text(doc, String(i + 1), cx + i * fw, y + 2.5, { size: 6, bold: true, w: fw, align: "center" });
  y += 11;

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
      text(doc, p.licence ?? "", x + 2, y + 3.5, { size: 6.5, w: 50 });
      text(doc, `${p.name}${p.is_captain ? " (CAP)" : ""}`, x + 56, y + 3, { size: 7.5, w: 146 });
      text(doc, p.jersey_number, x + 204, y + 3, { size: 8, bold: true, w: 22, align: "center" });
      // player in: starters a blue ✕ in a red circle; others a ✕ in the colour of the period they entered
      const ix = x + 226 + 13;
      const iy = y + RH / 2;
      if (p.is_starter) {
        cross(doc, ix, iy, 3, BLUE);
        doc.lineWidth(0.8).circle(ix, iy, 5.2).stroke(RED);
      } else if (p.entered_period) {
        cross(doc, ix, iy, 3, periodColor(p.entered_period));
      }
      const fouls = sortEvents(events.filter((e) => e.kind === "foul" && e.sheet_player_id === p.id));
      fouls.slice(0, 5).forEach((e, i) => foulMark(doc, e, cx + i * fw, y, fw, RH));
      const line = d.line.get(p.id);
      if (line?.out && line.out !== "5 greșeli") {
        // disqualified: "GD" in the remaining boxes
        for (let i = Math.min(fouls.length, 5); i < 5; i++) text(doc, "GD", cx + i * fw, y + 3.5, { w: fw, align: "center", size: 6, bold: true });
      }
    }
    y += RH;
  }

  // coaches
  for (const [role, key] of [
    ["Antrenor", "coach"],
    ["Antrenor secund", "assistant"],
  ] as const) {
    const nameV = sheet[`${side}_${key}` as "home_coach"] ?? "";
    box(doc, x, y, 54 + 150 + 22 + 26, RH);
    text(doc, role, x + 2, y + 3.5, { size: 6, color: GREY });
    text(doc, nameV, x + 56, y + 3, { size: 7.5, w: 190 });
    for (let i = 0; i < 3; i++) box(doc, x + 252 + i * fw, y, fw, RH);
    if (key === "coach") {
      sortEvents(events.filter((e) => e.kind === "coach_foul" && e.side === side))
        .slice(0, 3)
        .forEach((e, i) => foulMark(doc, e, x + 252 + i * fw, y, fw, RH));
      if (d.coach[side].out) text(doc, "GD", x + 252 + 3 * fw, y + 3.5, { size: 6.5, bold: true, w: 2 * fw, align: "center" });
    }
    y += RH;
  }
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
function runningScore(doc: Doc, sheet: Sheet, events: SheetEvent[], numbers: Map<string, string>, x: number, y: number, w: number): number {
  text(doc, "SCOR PROGRESIV", x, y, { size: 7, bold: true, w, align: "center" });
  y += 10;
  const gw = w / 4;
  const cw = gw / 4;
  const RH = 11.5;
  for (let g = 0; g < 4; g++) {
    const gx = x + g * gw;
    ["A", "", "", "B"].forEach((h, i) => text(doc, h, gx + i * cw, y, { w: cw, align: "center", size: 6, bold: true }));
  }
  y += 9;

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
  return y + 40 * RH;
}


function scores(doc: Doc, sheet: Sheet, d: ReturnType<typeof derive>, x: number, y: number, w: number) {
  text(doc, "SCOR", x, y, { size: 7, bold: true });
  y += 10;
  const periods = Math.max(4, sheet.period);
  const rh = 11;
  for (let p = 1; p <= periods; p++) {
    const s = d.byPeriod.get(p) ?? { home: 0, away: 0 };
    const label = p <= 4 ? `Sfertul ${p}` : `Prelungirea ${p - 4}`;
    box(doc, x, y, w, rh);
    text(doc, label, x + 3, y + 2.5, { size: 6.5 });
    text(doc, `A ${s.home}  –  ${s.away} B`, x + 70, y + 2.5, { size: 7, bold: true, color: periodColor(p) });
    y += rh;
  }
  y += 4;
  box(doc, x, y, w, 30);
  text(doc, "Scor final", x + 3, y + 2, { size: 6, color: GREY });
  text(doc, `Echipa A ${d.score.home}  –  ${d.score.away} Echipa B`, x + 3, y + 10, { size: 9, bold: true });
  const winner = d.score.home === d.score.away ? "—" : d.score.home > d.score.away ? sheet.home_name : sheet.away_name;
  text(doc, `Câștigătoare: ${sheet.status === "ended" ? winner : "meci neîncheiat"}`, x + 3, y + 21, { size: 6.5, w: w - 6 });
}

function officialsBox(doc: Doc, input: SheetPdfInput, x: number, y: number, w: number) {
  text(doc, "OFICIALI", x, y, { size: 7, bold: true });
  y += 10;
  const rows = ["Scorer", "Asistent scorer", "Cronometror", 'Operator 24"', "Arbitru 1 (crew chief)", "Arbitru 2 (umpire 1)", "Arbitru 3 (umpire 2)"];
  const label: Record<string, string> = {
    "Arbitru 1 (crew chief)": "Crew chief",
    "Arbitru 2 (umpire 1)": "Umpire 1",
    "Arbitru 3 (umpire 2)": "Umpire 2",
  };
  for (const r of rows) {
    box(doc, x, y, w, 12);
    text(doc, label[r] ?? r, x + 3, y + 3, { size: 6.5, color: GREY });
    text(doc, input.officials.find((o) => o.label === r)?.name ?? "—", x + 82, y + 3, { size: 7, w: w - 86 });
    y += 12;
  }
  if (input.sheet.ended_at) text(doc, `Meci încheiat la ora ${fmtTime(input.sheet.ended_at)}`, x, y + 4, { size: 6.5, color: GREY });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" });
}
