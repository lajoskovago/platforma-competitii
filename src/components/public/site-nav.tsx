"use client";

import { CalendarDays, Home, Newspaper, Star, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; also?: string[] };

/** Computers: all sections inline in the header. */
const DESKTOP: Item[] = [
  { href: "/", label: "Acasă" },
  { href: "/regional", label: "Regional", also: ["/campionat"] },
  { href: "/campionatul-national", label: "Național" },
  { href: "/program", label: "Program și rezultate" },
  { href: "/stiri", label: "Știri" },
  { href: "/cluburi", label: "Cluburi" },
  { href: "/urmaresc", label: "⭐ Echipele mele", also: ["/echipa"] },
];

/** Phones: 5 tabs at the bottom, always all visible (Regional / Național share "Campionate"). */
const MOBILE = [
  { href: "/", label: "Acasă", icon: Home },
  { href: "/program", label: "Program", icon: CalendarDays, also: ["/joc"] },
  { href: "/regional", label: "Campionate", icon: Trophy, also: ["/campionat", "/campionatul-national"] },
  { href: "/stiri", label: "Știri", icon: Newspaper },
  { href: "/urmaresc", label: "Echipele mele", icon: Star, also: ["/echipa"] },
];

function isActive(pathname: string, item: Item) {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.also ?? [])].some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** Public site menu: inline links in the header on computers, a bottom tab bar on phones. */
export function SiteNav({ variant }: { variant: "desktop" | "mobile" }) {
  const pathname = usePathname();
  if (variant === "desktop") {
    return (
      <nav aria-label="Meniu" className="hidden items-center gap-1 md:flex">
        {DESKTOP.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                active ? "bg-brand-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-brand-900"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }
  // one tab lit: the first that matches
  const activeHref = MOBILE.find((i) => isActive(pathname, i))?.href;
  return (
    <nav
      aria-label="Meniu"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-subtle bg-white/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)", viewTransitionName: "fc-tabbar" }}
    >
      <div className="flex">
        {MOBILE.map((item) => {
          const active = item.href === activeHref;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] leading-tight ${
                active ? "font-semibold text-brand-900" : "text-slate-500"
              }`}
            >
              {active && <span aria-hidden className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-court-orange" />}
              <Icon
                aria-hidden
                className={`size-5 ${active ? "text-court-orange" : ""}`}
                fill={item.icon === Star && active ? "currentColor" : "none"}
              />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Regional | Național switch at the top of both championship pages (phones and computers). */
export function ChampionshipSwitch({ active }: { active: "regional" | "national" }) {
  const tab = (key: "regional" | "national", href: string, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`flex min-h-10 flex-1 items-center justify-center rounded-full px-4 text-sm font-semibold transition sm:flex-none ${
        active === key ? "bg-brand-900 text-white shadow-sm" : "text-slate-600 hover:text-brand-900"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <div className="mb-5 flex rounded-full border border-subtle bg-surface p-1 sm:inline-flex">
      {tab("regional", "/regional", "Regional")}
      {tab("national", "/campionatul-national", "Național")}
    </div>
  );
}
