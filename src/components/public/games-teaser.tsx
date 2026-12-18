import Link from "next/link";

/** Mini-games available on the public site. `file` is served from public/mini-jocuri. */
export const MINI_GAMES = [
  {
    slug: "aruncari-libere",
    file: "/mini-jocuri/aruncari-libere.html",
    title: "Aruncări libere",
    icon: "🏀",
    description: "10 aruncări de la linia de aruncări libere. Coș curat: 3 puncte, din panou sau inel: 2. Câte poți face?",
  },
] as const;

/** "Too long until the next game?" link to the mini-games. */
export function GamesTeaser({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/jocuri"
      className={`flex items-center gap-3 rounded-2xl border border-brand-200 bg-white px-4 py-3 text-sm text-brand-900 shadow-sm hover:border-brand-300 hover:shadow-md ${className}`}
    >
      <span aria-hidden className="text-2xl">⏳</span>
      <span className="min-w-0 flex-1">
        <b>Prea mult timp până la următorul meci?</b>
        <span className="block text-xs text-slate-600">Joacă Aruncări libere și provoacă-ți prietenii.</span>
      </span>
      <span aria-hidden className="text-lg">🏀</span>
    </Link>
  );
}
