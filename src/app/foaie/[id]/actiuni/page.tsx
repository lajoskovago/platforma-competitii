import type { Metadata } from "next";
import { loadSheet } from "../../load";
import { ActionList } from "./action-list";

export const metadata: Metadata = { title: "Acțiunile foii de joc" };

export default async function SheetActionsPage({ params }: PageProps<"/foaie/[id]/actiuni">) {
  const { id } = await params;
  const data = await loadSheet(id);
  return <ActionList initial={data} />;
}
