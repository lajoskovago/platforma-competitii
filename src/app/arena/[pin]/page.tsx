import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Player } from "./player";

export const metadata: Metadata = { title: "Arena", robots: { index: false } };

export default async function ArenaPlayerPage({ params }: PageProps<"/arena/[pin]">) {
  const { pin } = await params;
  if (!/^\d{6}$/.test(pin)) notFound();
  return <Player pin={pin} />;
}
