import Link from "next/link";

/** Mini-games available on the public site. `file` is served from public/mini-jocuri. */
export const MINI_GAMES = [
  {
    slug: "aruncari-libere",
    file: "/mini-jocuri/aruncari-libere.html",
    title: "Aruncări libere",
    icon: "🏀",
    description: "10 aruncări libere. Coș curat: 3 puncte, din panou sau inel: 2. Câte poți face?",
  },
  {
    slug: "concurs-triple",
    file: "/mini-jocuri/concurs-triple.html",
    title: "Concursul de triple",
    icon: "🎯",
    description: "5 poziții pe linia de 3 puncte, mingi bonus și 70 de secunde. Oprește indicatorul în zona verde.",
  },
  {
    slug: "ultima-secunda",
    file: "/mini-jocuri/arcade.html#buzzer",
    title: "Ultima secundă",
    icon: "⏱️",
    description: "Aruncă cât mai aproape de sirenă: oprește ceasul de atac la 0,3 secunde, fără să-l vezi.",
  },
  {
    slug: "prinde-recuperarea",
    file: "/mini-jocuri/arcade.html#rebound",
    title: "Prinde recuperarea",
    icon: "🙌",
    description: "Prinde mingile care sar de pe inel. La 3 mingi scăpate jocul se termină.",
  },
  {
    slug: "pasa-la-omul-liber",
    file: "/mini-jocuri/arcade.html#pass",
    title: "Pasa la omul liber",
    icon: "🤝",
    description: "Pasează la coechipierul liber înainte de 5 secunde. Tot mai repede!",
  },
  {
    slug: "dribling",
    file: "/mini-jocuri/dribling.html",
    title: "Dribling printre jaloane",
    icon: "🔶",
    description: "Driblează printre jaloane fără să le atingi. Viteza crește pe parcurs.",
  },
  {
    slug: "blocheaza-aruncarea",
    file: "/mini-jocuri/blocheaza.html",
    title: "Blochează aruncarea",
    icon: "✋",
    description: "Atinge mingea înainte să ajungă la coș. La 3 coșuri primite jocul se termină.",
  },
  {
    slug: "ceasul-de-24",
    file: "/mini-jocuri/ceasul-24.html",
    title: "Ceasul de 24",
    icon: "⏲️",
    description: "Citește faza și alege: pasezi, pătrunzi sau arunci, înainte să expire ceasul de atac.",
  },
] as const;

export function findMiniGame(slug: string) {
  return MINI_GAMES.find((g) => g.slug === slug);
}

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
        <span className="block text-xs text-slate-600">Joacă un mini-joc de baschet și provoacă-ți prietenii.</span>
      </span>
      <span aria-hidden className="text-lg">🏀</span>
    </Link>
  );
}
