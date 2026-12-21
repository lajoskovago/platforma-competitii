import type { NextRequest } from "next/server";
import { getCurrentUser, isNominator } from "@/lib/auth";
import { REFEREE_POSITIONS, TABLE_POSITIONS, formatDate, type OfficialPosition } from "@/lib/format";
import { cleanPlanFilters, getNominationPlan, type PlanGame } from "@/lib/nomination-plan";
import { capitalize, pdfResponse, renderTablePdf, slug, type PdfSection } from "@/lib/pdf";

export const runtime = "nodejs";

const MARK = { accepted: "", pending: " (?)", rejected: " (refuzat)" } as const;
const TABLE_SHORT: Partial<Record<OfficialPosition, string>> = {
  scorer: "Sc",
  assistant_scorer: "As",
  timekeeper: "Cr",
  shot_clock: "24",
  statistician_1: "St1",
  statistician_2: "St2",
  statistician_3: "St3",
};

const names = (g: PlanGame, list: readonly OfficialPosition[], prefix?: Partial<Record<OfficialPosition, string>>) =>
  list
    .map((p) => {
      const c = g.current[p];
      return c ? `${prefix ? `${prefix[p]}: ` : ""}${c.name}${MARK[c.status]}` : "";
    })
    .filter(Boolean)
    .join(", ");

/** The program of a period with nominations, like the referees' spreadsheets. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isNominator(user)) return new Response("Neautorizat", { status: 403 });
  const f = cleanPlanFilters(Object.fromEntries(request.nextUrl.searchParams), user.isMaster);
  const { blocks } = await getNominationPlan(user, f);

  const sections: PdfSection[] = blocks.map((b) => ({
    heading: `${b.title} — ${b.sub}`,
    rows: b.games.map((g) => [
      `${capitalize(formatDate(g.date))} ${g.time}`,
      `${g.home} – ${g.away}${g.label ? ` (${g.label})` : ""}`,
      g.referees ? names(g, REFEREE_POSITIONS) || "—" : "",
      g.table ? names(g, TABLE_POSITIONS, TABLE_SHORT) || "—" : "",
    ]),
  }));
  const count = blocks.reduce((n, b) => n + b.games.length, 0);

  const pdf = await renderTablePdf({
    title: "Program jocuri și nominalizări",
    subtitle: [
      f.de === f.pana ? capitalize(formatDate(f.de)) : `${formatDate(f.de)} – ${formatDate(f.pana)}`,
      f.oras,
      f.regiune,
    ]
      .filter(Boolean)
      .join("  ·  "),
    countLabel: `${count} meciuri`,
    note: "(?) = nu a răspuns încă · Sc scorer, As asistent, Cr cronometror, 24 operator 24\", St statistician",
    columns: [
      { title: "Data / ora", width: 120, bold: true },
      { title: "Meci", width: 240 },
      { title: "Arbitri", width: 200 },
      { title: "Oficiali de masă", width: 210 },
    ],
    sections,
    empty: "Niciun meci în perioada aleasă.",
  });
  return pdfResponse(pdf, `nominalizari-${f.de}${f.oras ? `-${slug(f.oras)}` : ""}.pdf`);
}
