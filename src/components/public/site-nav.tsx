"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Acasă" },
  { href: "/regional", label: "Regional", also: ["/campionat"] },
  { href: "/campionatul-national", label: "Național" },
  { href: "/program", label: "Program și rezultate", short: "Program" },
  { href: "/stiri", label: "Știri" },
  { href: "/urmaresc", label: "⭐ Echipele mele", short: "⭐ Echipele mele", also: ["/echipa"] },
];

function isActive(pathname: string, item: (typeof ITEMS)[number]) {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.also ?? [])].some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** Public site menu: inline links on computers, a scrollable row of pills on phones. */
export function SiteNav({ variant }: { variant: "desktop" | "mobile" }) {
  const pathname = usePathname();
  if (variant === "desktop") {
    return (
      <nav aria-label="Meniu" className="hidden items-center gap-1 md:flex">
        {ITEMS.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                active ? "bg-accent-400 text-brand-900" : "text-brand-100 hover:bg-white/10 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }
  return (
    <nav aria-label="Meniu" className="no-scrollbar -mb-px flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
      {ITEMS.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${
              active ? "bg-accent-400 font-semibold text-brand-900" : "bg-white/10 text-brand-50"
            }`}
          >
            {item.short ?? item.label}
          </Link>
        );
      })}
    </nav>
  );
}
