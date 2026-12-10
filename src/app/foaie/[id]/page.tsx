import type { Metadata } from "next";
import { loadSheet } from "../load";
import { Scorer } from "./scorer";

export const metadata: Metadata = { title: "Foaia de joc" };

export default async function ScorerPage({ params }: PageProps<"/foaie/[id]">) {
  const { id } = await params;
  const { back, ...data } = await loadSheet(id);
  return <Scorer initial={data} back={back} />;
}
