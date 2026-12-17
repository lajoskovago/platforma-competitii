import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { APP_NAME } from "@/lib/brand";
import { drawBrandMark } from "@/lib/pdf-brand";
import { FRB_LOGO } from "@/lib/frb-logo";

const FONT = path.join(process.cwd(), "node_modules/dejavu-fonts-ttf/ttf/DejaVuSansCondensed.ttf");
const FONT_BOLD = path.join(process.cwd(), "node_modules/dejavu-fonts-ttf/ttf/DejaVuSansCondensed-Bold.ttf");
const BLACK = "#111111";
const GREY = "#6b7280";

export type RosterPdfInput = {
  team: string;
  opponent: string;
  /** e.g. "Campionatul Național 2026/2027" */
  competition: string;
  gender: "M" | "F" | null;
  /** "20.12.2026" */
  date: string;
  time: string;
  place: string;
  /** sorted by jersey number; only number and name go on the L-12 */
  players: { jersey: string; name: string }[];
  headCoach: string;
  assistantCoach: string;
  generatedAt: string;
};

const STAFF = [
  "Antrenor principal",
  "Antrenor secund 1",
  "Antrenor secund 2",
  "Director tehnic",
  "Director sportiv",
  "Manager",
  "Medic",
  "Preparator",
  "Statistician",
];

/** "Campionatul Național 2026/2027" for a game day (the season starts in August). */
export function nationalSeason(isoDay: string) {
  const [y, m] = isoDay.split("-").map(Number);
  const start = m >= 8 ? y : y - 1;
  return `Campionatul Național ${start}/${start + 1}`;
}

/** "U16M" -> "M"; "L1F" -> "F". */
export function categoryGender(code: string | null | undefined): "M" | "F" | null {
  const last = code?.slice(-1);
  return last === "M" || last === "F" ? last : null;
}

/**
 * The FRB form L-12 "Lista oficială a echipei pentru joc", filled in: team, game, competition,
 * date, the 12 players (shirt number and name) and the head / assistant coach. The other columns
 * and staff rows stay empty, to be completed by hand, as on the paper form.
 */
export function renderRosterPdf(input: RosterPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40, font: FONT });
    doc.registerFont("regular", FONT);
    doc.registerFont("bold", FONT_BOLD);
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const L = 40;
    const W = doc.page.width - 80; // 515
    const R = L + W;
    doc.lineWidth(0.8).strokeColor(BLACK);

    // header: logo, title, form code
    doc.image(FRB_LOGO, L + 40, 30, { height: 78 });
    doc.font("bold").fontSize(9).fillColor(BLACK).text("FORMULAR L-12", L, 44, { width: W, align: "right" });
    doc.font("bold").fontSize(15).text("LISTA OFICIALĂ A ECHIPEI", L, 62, { width: W, align: "center" });
    doc.text("PENTRU JOC", { width: W, align: "center" });

    // player table columns (proportions of the paper form)
    const cols = [
      { title: "Licența", w: 55 },
      { title: "Număr tabelă", w: 64 },
      { title: "Număr echipament", w: 69 },
      { title: "Juc. U22 U23", w: 38 },
      { title: "Cetățenia", w: 57 },
      { title: "Naturalizat", w: 64 },
      { title: "Numele și prenumele", w: 168 },
    ];
    const xs: number[] = [L];
    for (const c of cols) xs.push(xs[xs.length - 1] + c.w);

    const box = (x: number, y: number, w: number, h: number) => doc.rect(x, y, w, h).stroke();
    const label = (t: string, x: number, y: number, h: number) =>
      doc.font("bold").fontSize(10).fillColor(BLACK).text(t, x + 4, y + h / 2 - 6, { lineBreak: false });
    const value = (t: string, x: number, y: number, h: number, w: number, align: "left" | "center" = "left") =>
      doc
        .font("regular")
        .fontSize(10.5)
        .fillColor(BLACK)
        .text(t, x + 4, y + h / 2 - 6.5, { width: w - 8, align, lineBreak: false, ellipsis: true });

    let y = 112;
    const top = y;
    // Echipa
    box(L, y, W, 26);
    label("Echipa:", L, y, 26);
    value(input.team, L + 52, y, 26, W - 52);
    y += 26;
    // Jocul
    box(L, y, W, 26);
    label("Jocul:", L, y, 26);
    value(`${input.team}  vs.  ${input.opponent}`, L + 44, y, 26, W - 44);
    y += 26;
    // Competiția | text | M / F
    const c1 = xs[2];
    const c2 = xs[6];
    box(L, y, c1 - L, 22);
    box(c1, y, c2 - c1, 22);
    box(c2, y, R - c2, 22);
    label("Competiția:", L, y, 22);
    value(input.competition, c1, y, 22, c2 - c1);
    // M / F: the category's one in bold, circled
    const mfY = y + 5;
    const mx = c2 + (R - c2) / 2 - 22;
    for (const [i, g] of (["M", "F"] as const).entries()) {
      const gx = mx + i * 32;
      doc
        .font(input.gender === g ? "bold" : "regular")
        .fontSize(11)
        .text(g, gx, mfY, { width: 12, align: "center", lineBreak: false });
      if (input.gender === g) doc.circle(gx + 6, mfY + 6.5, 8).stroke();
    }
    doc.font("regular").fontSize(11).text("/", mx + 18, mfY, { width: 8, lineBreak: false });
    y += 22;
    // Data | date, time | place
    box(L, y, c1 - L, 22);
    box(c1, y, c2 - c1, 22);
    box(c2, y, R - c2, 22);
    label("Data:", L, y, 22);
    value([input.date, input.time && `ora ${input.time}`].filter(Boolean).join(", "), c1, y, 22, c2 - c1);
    doc.font("regular").fontSize(8).text(input.place, c2 + 4, y + 7, { width: R - c2 - 8, lineBreak: false, ellipsis: true });
    y += 22;

    // header row of the player table
    const hh = 34;
    cols.forEach((c, i) => {
      box(xs[i], y, c.w, hh);
      const h = doc.font("bold").fontSize(8.5).heightOfString(c.title, { width: c.w - 4 });
      doc.text(c.title, xs[i] + 2, y + (hh - h) / 2, { width: c.w - 4, align: "center" });
    });
    y += hh;

    // 12 rows, "număr tabelă" 4..15
    const rh = 20;
    for (let i = 0; i < 12; i++) {
      const p = input.players[i];
      cols.forEach((c, ci) => box(xs[ci], y, c.w, rh));
      doc.font("bold").fontSize(10.5).text(String(i + 4), xs[1], y + 4.5, { width: cols[1].w, align: "center" });
      if (p) {
        value(p.jersey, xs[2], y, rh, cols[2].w, "center");
        value(p.name, xs[6], y, rh, cols[6].w);
      }
      y += rh;
    }
    box(L, y, W, 20);
    doc.font("bold").fontSize(10).text("Vă rugăm indicați numai 12 jucători cu drept de joc", L, y + 4.5, { width: W, align: "center" });
    y += 20;

    // staff: licence | role | (citizenship column) | name
    const staffName: Record<string, string> = { "Antrenor principal": input.headCoach, "Antrenor secund 1": input.assistantCoach };
    for (const role of STAFF) {
      box(L, y, cols[0].w, rh);
      box(xs[1], y, xs[4] - xs[1], rh);
      box(xs[4], y, cols[4].w, rh);
      box(xs[5], y, R - xs[5], rh);
      doc.font("bold").fontSize(10).text(role, xs[1] + 4, y + 4.5, { lineBreak: false });
      if (staffName[role]) value(staffName[role], xs[5], y, rh, R - xs[5]);
      y += rh;
    }
    // double outer frame, as on the paper form
    doc.lineWidth(1.6).rect(L - 3, top - 3, W + 6, y - top + 6).stroke();
    doc.lineWidth(0.8);

    y += 18;
    doc.font("bold").fontSize(10.5).fillColor(BLACK).text("Nume și semnătura delegat echipă:", L + 8, y);

    const credit = `Completat în ${APP_NAME} · ${input.generatedAt}`;
    doc.font("regular").fontSize(7);
    const creditY = doc.page.height - 50;
    drawBrandMark(doc, L + W - doc.widthOfString(credit) - 11, creditY - 1.5, 8);
    doc.fillColor(GREY).text(credit, L, creditY, { width: W, align: "right", lineBreak: false });
    doc.end();
  });
}

/** Rows of a saved list or game roster -> L-12 rows (shirt number, name), sorted by number. */
export function rosterPdfPlayers(
  rows: { jersey_number: string; player: { first_name: string; last_name: string } | null }[],
): RosterPdfInput["players"] {
  const key = (n: string) => (n === "00" ? -1 : Number(n));
  return rows
    .filter((r) => r.player)
    .sort((a, b) => key(a.jersey_number) - key(b.jersey_number))
    .map((r) => ({ jersey: r.jersey_number, name: `${r.player!.last_name} ${r.player!.first_name}` }));
}
