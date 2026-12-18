import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findMiniGame, MINI_GAMES } from "@/components/public/games-teaser";

export async function generateMetadata({ params }: PageProps<"/jocuri/[slug]">): Promise<Metadata> {
  const game = findMiniGame((await params).slug);
  return game ? { title: game.title, description: `${game.description} Mini-joc pe FiveCourt.` } : {};
}

/** One mini-game, embedded from public/mini-jocuri, with links to the others. */
export default async function MiniGamePage({ params }: PageProps<"/jocuri/[slug]">) {
  const game = findMiniGame((await params).slug);
  if (!game) notFound();
  const others = MINI_GAMES.filter((g) => g.slug !== game.slug);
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
        key={game.slug}
        src={game.file}
        title={game.title}
        className="mt-3 block h-[72dvh] min-h-[460px] w-full rounded-2xl border border-slate-200 bg-white shadow-sm"
        allow="autoplay"
      />
      <h2 className="mt-6 mb-2 font-display text-xl font-bold tracking-wide text-brand-900 uppercase">Alte jocuri</h2>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {others.map((g) => (
          <Link
            key={g.slug}
            href={`/jocuri/${g.slug}`}
            className="shrink-0 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-brand-900 shadow-sm hover:border-brand-300"
          >
            {g.icon} {g.title}
          </Link>
        ))}
      </div>
    </>
  );
}
