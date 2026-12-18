import type { Metadata } from "next";
import Link from "next/link";
import { MINI_GAMES } from "@/components/public/games-teaser";

export const metadata: Metadata = {
  title: "Mini-jocuri",
  description: "Prea mult timp până la următorul meci? Joacă un mini-joc de baschet pe FiveCourt.",
};

export default function GamesPage() {
  return (
    <>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">
        Mini-jocuri
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        Prea mult timp până la următorul meci? Joacă un joc, apoi provoacă-ți prietenii pe WhatsApp.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {MINI_GAMES.map((g) => (
          <Link
            key={g.slug}
            href={`/jocuri/${g.slug}`}
            className="group flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300 hover:shadow-md"
          >
            <span aria-hidden className="text-4xl">{g.icon}</span>
            <span className="min-w-0">
              <span className="block font-display text-2xl leading-none font-extrabold tracking-wide text-brand-900">{g.title}</span>
              <span className="mt-1 block text-sm text-slate-600">{g.description}</span>
              <span className="mt-2 inline-block font-semibold text-orange-700 group-hover:underline">Joacă acum →</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
