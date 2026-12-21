import { getTeamLogos } from "@/lib/public-site";

/**
 * Round badge next to a team's name: the club's logo when it has one,
 * otherwise the team's initials in a colour derived from its name (the same team always looks the same).
 */
const COLORS = [
  "bg-brand-100 text-brand-800",
  "bg-sky-100 text-sky-800",
  "bg-emerald-100 text-emerald-800",
  "bg-violet-100 text-violet-800",
  "bg-rose-100 text-rose-800",
  "bg-amber-100 text-amber-800",
  "bg-teal-100 text-teal-800",
  "bg-indigo-100 text-indigo-800",
];

const SKIP = new Set(["acs", "cs", "csm", "css", "lps", "asc", "bc", "cn", "scm", "club", "de", "baschet", "basketball", "nr."]);

function initials(name: string) {
  const words = name
    .replace(/\(.*?\)/g, "")
    .split(/[\s-]+/)
    .filter((w) => w && !SKIP.has(w.toLowerCase()));
  const picked = (words.length ? words : name.split(/\s+/)).slice(0, 2);
  return picked.map((w) => w[0]!.toUpperCase()).join("");
}

const SIZES = { sm: "h-6 w-6 text-[10px]", md: "h-8 w-8 text-xs", lg: "h-14 w-14 text-base" } as const;

export async function TeamMark({
  name,
  teamId,
  size = "md",
  className = "",
}: {
  name: string;
  teamId?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const logos = await getTeamLogos();
  const logo = (teamId && logos.byId.get(teamId)) || logos.byName.get(name);
  if (logo) {
    return (
      <span
        aria-hidden
        className={`${className || "inline-flex"} shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white p-0.5 ${SIZES[size]}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
      </span>
    );
  }
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className={`${className || "inline-flex"} shrink-0 items-center justify-center rounded-full font-semibold ${COLORS[h % COLORS.length]} ${SIZES[size]}`}
    >
      {initials(name)}
    </span>
  );
}
