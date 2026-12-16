import Link from "next/link";
import { BrandLogo, BrandMark, TricolourStripe } from "@/components/brand-logo";
import { AppNav, CurrentSection, type NavItem } from "@/components/app-nav";
import { isNominator, requireUser, type CurrentUser } from "@/lib/auth";
import { decontAccess } from "@/lib/decont";
import { getNominationTodo } from "@/lib/nomination-alerts";
import { APP_HOME } from "@/lib/brand";
import { TERMS_VERSION } from "@/lib/legal";
import { AcceptTerms } from "@/components/accept-terms";
import { isImpersonating } from "@/lib/impersonation";
import { signOut } from "../login/actions";
import { stopImpersonation } from "./impersonare/actions";

/** The pages this user can open, most used first (the phone tab bar shows the first 4–5). */
function navItems(user: CurrentUser): NavItem[] {
  const hasTeams = user.teamIds.size > 0;
  const nationalTeams = user.nationalTeamIds.size;
  const regionalTeams = user.teamIds.size - nationalTeams;
  const managesClub = user.managedClubIds.length > 0;
  const items: NavItem[] = [];
  const add = (cond: boolean, item: NavItem) => {
    if (cond && !items.some((i) => i.href === item.href)) items.push(item);
  };

  // referees / table officials
  add(user.isOfficial && user.regionNominations, { href: "/nominalizari", label: "Nominalizările mele", short: "Nominalizări", icon: "clipboard" });
  // coaches / club admins: regional teams and national teams in separate sections
  add(regionalTeams > 0 || (!hasTeams && !managesClub && !user.isOfficial && !user.isAdmin), {
    href: "/echipe",
    label: nationalTeams ? "Echipe regionale" : "Echipele mele",
    short: nationalTeams ? "Regional" : "Echipe",
    icon: "users",
    also: user.isAdmin ? [] : ["/grupa"],
  });
  add(nationalTeams > 0 || (managesClub && !user.isAdmin), {
    href: "/national",
    label: "Național",
    icon: "trophy",
    // team pages (lists) belong here when the user has no regional teams
    also: regionalTeams ? [] : ["/echipe"],
  });
  add(user.managedClubIds.length > 0, { href: "/club", label: "Clubul meu", short: "Club", icon: "club" });
  add(hasTeams || user.managedClubIds.length > 0, { href: "/jucatori", label: "Jucători", icon: "players" });
  // admins
  add(user.isAdmin, { href: "/admin", label: "Regional", icon: "grid", also: ["/grupa"] });
  add(user.isAdmin, { href: "/national", label: "Național", icon: "trophy" });
  add(user.isAdmin || hasTeams || user.isOfficial || user.canNominate, {
    href: "/amicale",
    label: "Amicale",
    icon: "handshake",
  });
  add(user.isAdmin || user.isOfficial || user.canNominate, { href: "/meciuri", label: "Meciuri", icon: "calendar", also: ["/meci"] });
  // international games (e.g. FIBA Eurocup) of senior / national teams
  add(user.isAdmin || nationalTeams > 0, { href: "/internationale", label: "Internațional", icon: "globe" });
  add(user.isOfficial || user.isAdmin, { href: "/foaie-test", label: "Meci de test", short: "Test", icon: "practice" });
  add(user.isOfficial && user.regionNominations, { href: "/indisponibilitate", label: "Indisponibilitatea mea", short: "Indisponibil", icon: "calendarOff" });
  add(isNominator(user), { href: "/indisponibilitati", label: "Indisponibilități", icon: "calendarX" });
  add(decontAccess(user) !== null, { href: "/decont", label: "Decont", icon: "wallet" });
  add(isNominator(user), { href: "/raport", label: "Raport", icon: "chart" });
  add(user.isAdmin, { href: "/admin/cluburi", label: "Cluburi", icon: "shirt", also: ["/admin/echipe"] });
  add(user.isAdmin, { href: "/jucatori", label: "Jucători", icon: "players" });
  add(user.isAdmin, { href: "/admin/utilizatori", label: "Utilizatori", icon: "userCog" });
  add(user.isAdmin, { href: "/admin/stiri", label: "Știri", icon: "news" });
  add(true, { href: "/cont", label: "Contul meu", short: "Cont", icon: "account" });
  return items;
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const impersonating = await isImpersonating();
  const items = navItems(user);
  // nominators: number of refusals / unanswered / empty positions on "Meciuri"
  const todo = isNominator(user) ? (await getNominationTodo(user)).length : 0;
  if (todo) for (const i of items) if (i.href === "/meciuri") i.badge = todo;

  return (
    <>
      {impersonating && (
        <div className="sticky top-0 z-20 bg-red-600 px-4 py-2 text-sm text-white">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
            <span>
              👤 Sunteți conectat ca <strong>{user.fullName || user.email}</strong> (suport). Acțiunile se fac în numele
              acestui utilizator.
            </span>
            <form action={stopImpersonation}>
              <button className="min-h-9 rounded-lg bg-white px-3 font-semibold text-red-700">Revino la contul meu</button>
            </form>
          </div>
        </div>
      )}
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <Link href={APP_HOME} className="flex min-w-0 items-center gap-2 py-1 font-bold">
            <span className="sm:hidden">
              <BrandMark size={32} />
            </span>
            <span className="hidden sm:block">
              <BrandLogo size={32} />
            </span>
          </Link>
          {/* phone: name of the current page instead of the app name */}
          <div className="min-w-0 flex-1 sm:hidden">
            <CurrentSection items={items} />
          </div>
          {/* phones with up to 5 pages have no "Mai mult" sheet: show "Ieșire" in the header */}
          <form action={signOut} className={items.length <= 5 ? "" : "hidden sm:block"}>
            <button className="min-h-11 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100">Ieșire</button>
          </form>
        </div>
        <AppNav items={items} signOut={signOut} variant="top" />
        <TricolourStripe />
      </header>
      <AppNav items={items} signOut={signOut} variant="bottom" />
      {/* bottom padding leaves room for the phone tab bar */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-4 pb-28 sm:pb-16">
        {/* the current Terms / Privacy Policy must be accepted once (not in support mode) */}
        {!impersonating && user.termsVersion !== TERMS_VERSION ? <AcceptTerms again={!!user.termsVersion} /> : children}
      </main>
    </>
  );
}
