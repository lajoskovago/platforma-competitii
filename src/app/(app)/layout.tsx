import { createSupabaseServer } from "@/lib/supabase/server";
import { FeedbackButton } from "@/components/feedback-button";
import Link from "next/link";
import { PrizeReminder } from "@/components/prize-reminder";
import { House } from "lucide-react";
import { BrandLogo, BrandMark } from "@/components/brand-logo";
import { AppNav, CurrentSection, type NavItem } from "@/components/app-nav";
import { canEditNews, hasStreamRole, isNominator, requireUser, type CurrentUser } from "@/lib/auth";
import { decontAccess } from "@/lib/decont";
import { getNominationTodo } from "@/lib/nomination-alerts";
import { APP_HOME } from "@/lib/brand";
import { TERMS_VERSION } from "@/lib/legal";
import { AcceptTerms } from "@/components/accept-terms";
import { InstallPrompt } from "@/components/install-prompt";
import { CourtBackdrop } from "@/components/court-backdrop";
import { isImpersonating } from "@/lib/impersonation";
import { canUseQuiz } from "@/lib/quiz";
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
  add(user.isOfficial && user.regionNominations, { group: "officials", href: "/nominalizari", label: "Nominalizările mele", short: "Nominalizări", icon: "clipboard" });
  // coaches / club admins: regional teams and national teams in separate sections
  add(regionalTeams > 0 || (!hasTeams && !managesClub && !user.isOfficial && !user.isAdmin), {
    group: "teams", href: "/echipe",
    label: nationalTeams ? "Echipe regionale" : "Echipele mele",
    short: nationalTeams ? "Regional" : "Echipe",
    icon: "users",
    also: user.isAdmin ? [] : ["/grupa"],
  });
  // coaches use Players most after their games: right after the first entry (phone tab bar order)
  add(hasTeams || user.managedClubIds.length > 0, { group: "teams", href: "/jucatori", label: "Jucători", icon: "players" });
  add(nationalTeams > 0 || (managesClub && !user.isAdmin), {
    group: "teams", href: "/national",
    label: "Național",
    icon: "trophy",
    // team pages (lists) belong here when the user has no regional teams
    also: regionalTeams ? [] : ["/echipe"],
  });
  add(user.managedClubIds.length > 0, { group: "teams", href: "/club", label: "Clubul meu", short: "Club", icon: "club" });
  add(user.arenaClubIds.length > 0 || hasTeams, { group: "teams", href: "/pagina-club", label: "Pagina clubului", short: "Pagina", icon: "megaphone" });
  add(user.arenaClubIds.length > 0 || user.isMaster, { group: "teams", href: "/quiz", label: "Arena (quiz fani)", short: "Arena", icon: "arena", also: ["/arena"] });
  // admins
  add(user.isAdmin, { group: "competitions", href: "/admin", label: "Regional", icon: "grid", also: ["/grupa"] });
  add(user.isAdmin, { group: "competitions", href: "/national", label: "Național", icon: "trophy" });
  add(user.isAdmin || hasTeams || user.isOfficial || user.canNominate, {
    group: "competitions", href: "/amicale",
    label: "Amicale",
    icon: "handshake",
  });
  add(user.isAdmin || user.isOfficial || user.canNominate || hasStreamRole(user), { group: "competitions", href: "/meciuri", label: "Meciuri", icon: "calendar", also: ["/meci"] });
  // international games (e.g. FIBA Eurocup) of senior / national teams
  add(user.isMaster || user.customOrganisers.length > 0, {
    group: "competitions",
    href: "/organizator",
    label: "Campionate proprii",
    short: "Campionate",
    icon: "medal",
  });
  add(user.isAdmin || nationalTeams > 0, { group: "competitions", href: "/internationale", label: "Internațional", icon: "globe" });
  add(user.isOfficial || user.isAdmin, { group: "competitions", href: "/foaie-test", label: "Meci de test", short: "Test", icon: "practice" });
  add(user.isOfficial && user.regionNominations, { group: "officials", href: "/indisponibilitate", label: "Indisponibilitatea mea", short: "Indisponibil", icon: "calendarOff" });
  add(canUseQuiz(user), { group: "officials", href: "/teste", label: "Teste regulament", short: "Teste", icon: "quiz" });
  add(isNominator(user), { group: "officials", href: "/indisponibilitati", label: "Indisponibilități", icon: "calendarX" });
  add(isNominator(user), { group: "officials", href: "/nominalizari-perioada", label: "Nominalizări pe perioadă", short: "Nominalizări", icon: "grid" });
  add(isNominator(user), { group: "officials", href: "/disponibilitate", label: "Disponibilitate", icon: "calendarCheck" });
  add(decontAccess(user) !== null, { group: "finance", href: "/decont", label: "Decont", icon: "wallet" });
  add(isNominator(user), { group: "finance", href: "/raport", label: "Raport", icon: "chart" });
  add(user.isAdmin, { group: "admin", href: "/admin/cluburi", label: "Cluburi", icon: "shirt", also: ["/admin/echipe"] });
  add(user.isAdmin, { group: "admin", href: "/jucatori", label: "Jucători", icon: "players" });
  add(user.canViewUsers, { group: "admin", href: "/admin/utilizatori", label: "Utilizatori", icon: "userCog", also: ["/admin/roluri"] });
  add(canEditNews(user), { group: "admin", href: "/admin/stiri", label: "Știri", icon: "news" });
  add(user.isMaster || user.adminRegions.length > 0, { group: "admin", href: "/admin/postari-cluburi", label: "Postări cluburi", short: "Postări", icon: "shield" });
  add(user.isMaster, { group: "admin", href: "/admin/statistici", label: "Statistici", icon: "stats" });
  add(user.isMaster, { group: "admin", href: "/admin/contact", label: "Mesaje de contact", short: "Contact", icon: "mail" });
  add(user.isMaster, { group: "admin", href: "/admin/feedback", label: "Feedback", icon: "feedback" });
  add(true, { group: "account", href: "/cont", label: "Contul meu", short: "Cont", icon: "account" });
  return items;
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const impersonating = await isImpersonating();
  const items = navItems(user);
  // nominators: number of refusals / unanswered / empty positions on "Meciuri"
  const todo = isNominator(user) ? (await getNominationTodo(user)).length : 0;
  if (todo) for (const i of items) if (i.href === "/meciuri") i.badge = todo;
  // owner: open messages from "Trimite feedback"
  if (user.isMaster) {
    const { count } = await (await createSupabaseServer())
      .from("feedback")
      .select("id", { count: "exact", head: true })
      .is("resolved_at", null);
    if (count) for (const i of items) if (i.href === "/admin/feedback") i.badge = count;
    const { count: contact } = await (await createSupabaseServer())
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .is("answered_at", null);
    if (contact) for (const i of items) if (i.href === "/admin/contact") i.badge = contact;
  }

  return (
    <>
      {/* computers (from 1024 px): fixed sidebar with the grouped menu */}
      <aside
        className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-subtle bg-surface lg:flex"
        style={{ viewTransitionName: "fc-sidebar" }}
      >
        <Link href={APP_HOME} className="block px-6 pt-5 pb-3">
          <BrandLogo size={28} />
        </Link>
        <AppNav items={items} signOut={signOut} variant="side" />
      </aside>

      <div className="relative isolate flex flex-1 flex-col lg:pl-60">
        {/* the login page's quiet court lines, behind every page */}
        <CourtBackdrop className="opacity-60 lg:left-60" />
        <InstallPrompt className="bottom-24 lg:bottom-6 lg:left-60" />
        <PrizeReminder />
        {impersonating && (
          <div className="sticky top-0 z-20 bg-red-600 px-4 py-2 text-sm text-white">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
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
        {/* phones and tablets: logo + current page; the menu is the bottom tab bar */}
        <header className="sticky top-0 z-10 border-b border-subtle bg-surface lg:hidden" style={{ viewTransitionName: "fc-header" }}>
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
            <Link href={APP_HOME} className="flex min-w-0 items-center gap-2 py-1 font-bold">
              <span className="sm:hidden">
                <BrandMark size={32} />
              </span>
              <span className="hidden sm:block">
                <BrandLogo size={30} />
              </span>
            </Link>
            <div className="min-w-0 flex-1">
              <CurrentSection items={items} />
            </div>
            {/* back to the public site (results, program, news): otherwise unreachable from the installed app */}
            <Link
              href="/"
              aria-label="Site-ul public: program și rezultate"
              title="Site-ul public"
              className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <House className="size-5" aria-hidden />
            </Link>
            <FeedbackButton variant="icon" />
            {/* with up to 5 pages there is no "Mai mult" sheet: "Ieșire" stays in the header */}
            {items.length <= 5 && (
              <form action={signOut}>
                <button className="min-h-11 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100">Ieșire</button>
              </form>
            )}
          </div>
        </header>
        {/* bottom padding leaves room for the phone tab bar */}
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-4 pb-28 lg:max-w-5xl lg:px-8 lg:py-6 lg:pb-12 xl:max-w-6xl">
          {/* the current Terms / Privacy Policy must be accepted once (not in support mode) */}
          {!impersonating && user.termsVersion !== TERMS_VERSION ? <AcceptTerms again={!!user.termsVersion} /> : children}
        </main>
      </div>
      <AppNav items={items} signOut={signOut} variant="bottom" />
    </>
  );
}
