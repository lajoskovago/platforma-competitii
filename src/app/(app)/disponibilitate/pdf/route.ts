import type { NextRequest } from "next/server";
import { getCurrentUser, isNominator } from "@/lib/auth";
import { cleanAvailabilityFilters, getAvailability } from "@/lib/availability";
import { formatDate } from "@/lib/format";
import { capitalize, pdfResponse, renderTablePdf, slug, type PdfSection } from "@/lib/pdf";

export const runtime = "nodejs";

/** PDF of who is available, with the same filters as /disponibilitate. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isNominator(user)) return new Response("Neautorizat", { status: 403 });
  const f = cleanAvailabilityFilters(Object.fromEntries(request.nextUrl.searchParams), user.isMaster);
  const { days, region, hours } = await getAvailability(f, user.region);

  const who =
    f.tip === "masa"
      ? `Oficiali de masă${f.oras ? ` din ${f.oras}` : ""}`
      : f.tip === "arbitri"
        ? `Arbitri ${region || "toate regiunile"}`
        : `Oficiali de masă${f.oras ? ` din ${f.oras}` : ""} și arbitri ${region || "toate regiunile"}`;
  const subtitle = [
    who,
    f.de === f.pana ? capitalize(formatDate(f.de)) : `${formatDate(f.de)} – ${formatDate(f.pana)}`,
    `Ore: ${hours}`,
  ].join("  ·  ");

  const sections: PdfSection[] = days.map((d) => ({
    heading: `${capitalize(formatDate(d.day))} — ${d.available.length} disponibili${d.unavailableCount ? `, ${d.unavailableCount} indisponibili` : ""}`,
    rows: d.available.map((p) => [
      p.full_name || "—",
      [p.is_referee && "Arbitru", p.is_table_official && "Oficial de masă"].filter(Boolean).join(", "),
      [p.city, p.region].filter(Boolean).join(" · ") || "—",
      p.games.map((g) => g.replace("⚠️ ", "! ")).join(", "),
    ]),
  }));
  const total = new Set(days.flatMap((d) => d.available.map((p) => p.id))).size;

  const pdf = await renderTablePdf({
    title: "Disponibilitate arbitri și oficiali",
    subtitle,
    countLabel: `${total} persoane disponibile cel puțin o zi`,
    note: "„!” = are deja un meci în intervalul ales.",
    columns: [
      { title: "Nume", width: 200, bold: true },
      { title: "Rol", width: 150 },
      { title: "Oraș / regiune", width: 150 },
      { title: "Deja nominalizat", width: 270 },
    ],
    sections,
    empty: "Nimeni disponibil pentru filtrele alese.",
  });
  return pdfResponse(pdf, `disponibilitate-${f.de}${f.oras ? `-${slug(f.oras)}` : ""}.pdf`);
}
