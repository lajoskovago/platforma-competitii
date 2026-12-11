import type { Metadata } from "next";
import { loadSheet } from "../../load";
import { LiveSheet } from "./live-sheet";

export const metadata: Metadata = { title: "Foaia de joc – live" };

export default async function LiveSheetPage({ params }: PageProps<"/foaie/[id]/live">) {
  const { id } = await params;
  const { back, canKeep, ...data } = await loadSheet(id, { keeperOnly: false });
  return <LiveSheet initial={data} back={back} canKeep={canKeep} />;
}
