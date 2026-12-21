"use client";

import { FeedbackButton } from "@/components/feedback-button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Building2, CalendarCheck2, CalendarDays, CalendarOff, CalendarX2, CircleUser, ClipboardCheck, ClipboardList, Globe, GraduationCap, Handshake, IdCard, LayoutGrid, LogOut, Mail, Medal, Menu, MessageSquarePlus, Megaphone, Newspaper, ShieldAlert, PartyPopper, Shirt, TrendingUp, Trophy, UserCog, Users, Wallet, X, type LucideIcon } from "lucide-react";

const ICONS = {
  calendar: CalendarDays,
  trophy: Trophy,
  medal: Medal,
  handshake: Handshake,
  globe: Globe,
  grid: LayoutGrid,
  users: Users,
  club: Building2,
  userCog: UserCog,
  account: CircleUser,
  clipboard: ClipboardCheck,
  calendarOff: CalendarOff,
  calendarX: CalendarX2,
  calendarCheck: CalendarCheck2,
  shirt: Shirt,
  wallet: Wallet,
  chart: BarChart3,
  news: Newspaper,
  players: IdCard,
  practice: ClipboardList,
  quiz: GraduationCap,
  feedback: MessageSquarePlus,
  mail: Mail,
  stats: TrendingUp,
  arena: PartyPopper,
  megaphone: Megaphone,
  shield: ShieldAlert,
} satisfies Record<string, LucideIcon>;

/** Sidebar sections on computers, in this order ("account" is pinned at the bottom). */
const GROUPS = [
  { key: "teams", label: "Echipe și club" },
  { key: "competitions", label: "Competiții" },
  { key: "officials", label: "Arbitri și oficiali" },
  { key: "finance", label: "Financiar și rapoarte" },
  { key: "admin", label: "Administrare" },
] as const;
export type NavGroup = (typeof GROUPS)[number]["key"] | "account";

export type NavItem = {
  /** sidebar section on computers */
  group: NavGroup;
  href: string;
  label: string;
  /** shorter label for the phone tab bar */
  short?: string;
  icon: keyof typeof ICONS;
  /** extra path prefixes that belong to this section (e.g. "/grupa" under "Echipele mele") */
  also?: string[];
  /** small red counter (e.g. nominations to fix) */
  badge?: number;
};

function Badge({ n, className = "" }: { n?: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={`inline-flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-4 text-white ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** Which item is the current section: the longest matching prefix wins. */
function activeHref(pathname: string, items: NavItem[]) {
  let best: { href: string; len: number } | null = null;
  for (const item of items) {
    for (const prefix of [item.href, ...(item.also ?? [])]) {
      const match = prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(prefix + "/");
      if (match && (!best || prefix.length > best.len)) best = { href: item.href, len: prefix.length };
    }
  }
  return best?.href ?? null;
}

/** Sidebar on computers, bottom tab bar (+ "Mai mult" sheet) on phones and tablets. */
export function AppNav({
  items,
  signOut,
  variant,
}: {
  items: NavItem[];
  signOut: () => Promise<void>;
  /** "side": computer sidebar (from 1024 px); "bottom": phone / tablet tab bar (must be outside the blurred header) */
  variant: "side" | "bottom";
}) {
  const pathname = usePathname();
  const active = activeHref(pathname, items);
  const [moreOpen, setMoreOpen] = useState(false);
  // close the sheet whenever the page changes ("adjust state on prop change" pattern)
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMoreOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = moreOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [moreOpen]);

  // phone: up to 5 tabs; with more pages, 4 tabs + "Mai mult"
  const tabs = items.length <= 5 ? items : items.slice(0, 4);
  const hasMore = items.length > 5;
  const activeInMore = hasMore && !tabs.some((t) => t.href === active);

  if (variant === "side") {
    const link = (item: NavItem) => {
      const Icon = ICONS[item.icon];
      const isActive = item.href === active;
      return (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive ? "page" : undefined}
          className={`relative flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition ${
            isActive ? "bg-brand-900 font-semibold text-white" : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-accent-400" : "text-slate-400"}`} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          <Badge n={item.badge} />
        </Link>
      );
    };
    const account = items.filter((i) => i.group === "account");
    return (
      <>
        <nav aria-label="Meniu principal" className="flex-1 space-y-4 overflow-y-auto px-3 py-2">
          {GROUPS.map((g) => {
            const list = items.filter((i) => i.group === g.key);
            if (!list.length) return null;
            return (
              <div key={g.key}>
                <div className="mb-1 px-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase">{g.label}</div>
                <div className="space-y-0.5">{list.map(link)}</div>
              </div>
            );
          })}
        </nav>
        <div className="space-y-0.5 border-t border-subtle px-3 py-3">
          <Link
            href="/"
            className="flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-sm text-slate-700 transition hover:bg-slate-100"
          >
            <Globe className="h-4 w-4 text-slate-400" aria-hidden /> Site-ul public
          </Link>
          <FeedbackButton variant="side" />
          {account.map(link)}
          <form action={signOut}>
            <button className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm text-slate-700 transition hover:bg-slate-100">
              <LogOut className="h-4 w-4 text-slate-400" aria-hidden /> Ieșire
            </button>
          </form>
        </div>
      </>
    );
  }

  return (
    <>
      {/* ---------------- phone: bottom tab bar */}
      <nav
        aria-label="Meniu principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)", viewTransitionName: "fc-tabbar" }}
      >
        <div className="flex">
          {tabs.map((item) => (
            <Tab key={item.href} item={item} active={item.href === active} />
          ))}
          {hasMore && (
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-expanded={moreOpen}
              className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${
                activeInMore ? "font-semibold text-brand-600" : "text-slate-500"
              }`}
            >
              {activeInMore && <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-accent-400" />}
              <span className="relative">
                <Menu className="h-5 w-5" aria-hidden />
                <Badge n={items.slice(4).reduce((t, i) => t + (i.badge ?? 0), 0)} className="absolute -right-3 -top-1.5" />
              </span>
              Mai mult
            </button>
          )}
        </div>
      </nav>

      {/* ---------------- phone: "Mai mult" sheet with every page */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Toate paginile">
          <button
            type="button"
            aria-label="Închide"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setMoreOpen(false)}
          />
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 shadow-xl"
            style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-semibold">Toate paginile</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                aria-label="Închide"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {items.map((item) => {
                const Icon = ICONS[item.icon];
                const isActive = item.href === active;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center text-xs ${
                      isActive
                        ? "border-brand-500 bg-brand-50 font-semibold text-brand-700"
                        : "border-slate-200 text-slate-700 active:bg-slate-50"
                    }`}
                  >
                    <span className="relative">
                      <Icon className="h-6 w-6" aria-hidden />
                      <Badge n={item.badge} className="absolute -right-3 -top-2" />
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <form action={signOut} className="mt-3">
              <button className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 text-sm text-slate-700">
                <LogOut className="h-4 w-4" aria-hidden /> Ieșire
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function Tab({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = ICONS[item.icon];
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] ${
        active ? "font-semibold text-brand-600" : "text-slate-500"
      }`}
    >
      {active && <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-accent-400" />}
      <span className="relative">
        <Icon className="h-5 w-5" aria-hidden />
        <Badge n={item.badge} className="absolute -right-3 -top-1.5" />
      </span>
      <span className="w-full truncate text-center">{item.short ?? item.label}</span>
    </Link>
  );
}

/** Name of the current section, for the phone header. */
export function CurrentSection({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const href = activeHref(pathname, items);
  const item = items.find((i) => i.href === href);
  if (!item) return null;
  return <span className="truncate text-sm font-semibold text-slate-700">{item.label}</span>;
}
