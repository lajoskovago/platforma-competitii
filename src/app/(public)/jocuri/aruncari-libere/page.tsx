import type { Metadata } from "next";
import Link from "next/link";
import { MINI_GAMES } from "@/components/public/games-teaser";

const game = MINI_GAMES[0];

export const metadata: Metadata = {
  title: game.title,
  description: `${game.description} Mini-joc pe FiveCourt.`,
};

export default function FreeThrowGamePage() {
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-display text-3xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-4xl">
          {game.icon} {game.title}
        </h1>
        <Link href="/jocuri" className="shrink-0 text-sm font-semibold text-brand-700 hover:underline">
          Toate jocurile
        </Link>
      </div>
      <p className="mt-1 text-sm text-slate-600">{game.description}</p>
      <iframe
        src={game.file}
        title={game.title}
        className="mt-3 block h-[72dvh] min-h-[460px] w-full rounded-2xl border border-slate-200 bg-white shadow-sm"
        allow="autoplay"
      />
    </>
  );
}
