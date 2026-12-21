import Link from "next/link";
import { Search } from "lucide-react";
import { SiteNav } from "@/components/public/site-nav";
import { getCurrentUser } from "@/lib/auth";
import { APP_HOME, APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { BrandLogo } from "@/components/brand-logo";
import { CourtBackdrop } from "@/components/court-backdrop";
import { InstallPrompt } from "@/components/install-prompt";
import { PrizeReminder } from "@/components/prize-reminder";

/** Layout of the public site (no login needed): results, standings, program and news. */
export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  return (
    <>
      <PrizeReminder />
      <header className="sticky top-0 z-20 border-b border-subtle bg-surface" style={{ viewTransitionName: "fc-header" }}>
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label={APP_NAME} className="min-w-0">
            <BrandLogo size={30} />
          </Link>
          <SiteNav variant="desktop" />
          <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href="/cauta"
            aria-label="Caută echipa"
            title="Caută echipa"
            className="flex size-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-brand-900"
          >
            <Search aria-hidden className="size-5" />
          </Link>
          <Link
            href={user ? APP_HOME : "/login"}
            className="shrink-0 rounded-lg bg-court-orange-strong px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-court-orange-strong-hover"
          >
            {user ? "Aplicația mea" : "Intră în cont"}
          </Link>
          </div>
        </div>
      </header>
      <SiteNav variant="mobile" />
      <CourtBackdrop />
      <InstallPrompt className="bottom-20 md:bottom-4" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-16 sm:px-6 sm:py-8 lg:px-8">{children}</main>
      <footer className="bg-navy pb-16 text-slate-300 md:pb-0">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 text-sm text-slate-300 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div>
            <BrandLogo size={30} tone="white" />
            <p className="mt-3 font-semibold text-white">{APP_TAGLINE}</p>
            <p className="mt-1">Rezultate, clasamente, scor live și foaia de joc digitală.</p>
          </div>
          <div className="space-y-1.5">
            <div className="font-semibold text-white">Competiții</div>
            <Link href="/regional" className="block hover:text-white">
              Campionate regionale
            </Link>
            <Link href="/campionatul-national" className="block hover:text-white">
              Campionatul Național
            </Link>
            <Link href="/program" className="block hover:text-white">
              Program și rezultate
            </Link>
            <Link href="/stiri" className="block hover:text-white">
              Știri
            </Link>
            <Link href="/cluburi" className="block hover:text-white">
              Cluburi
            </Link>
            <Link href="/urmaresc" className="block hover:text-white">
              ⭐ Notificări pentru echipa ta
            </Link>
            <Link href="/jocuri" className="block hover:text-white">
              🏀 Mini-jocuri
            </Link>
          </div>
          <div className="space-y-1.5">
            <div className="font-semibold text-white">Pentru cluburi și oficiali</div>
            <Link href="/inregistrare-antrenori" className="block hover:text-white">
              Înregistrare antrenori și cluburi
            </Link>
            <Link href="/inregistrare-oficiali" className="block hover:text-white">
              Înregistrare arbitri și oficiali
            </Link>
            <Link href={user ? APP_HOME : "/login"} className="block hover:text-white">
              {user ? "Aplicația mea" : "Intră în cont"}
            </Link>
            <Link href="/contact?subiect=organizer" className="block font-semibold text-white hover:underline">
              FiveCourt pentru competiția ta →
            </Link>
            <Link href="/contact" className="block hover:text-white">
              Contact
            </Link>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-wrap gap-x-5 gap-y-1 px-4 py-4 text-xs text-slate-400 sm:px-6 lg:px-8">
            <span>© {new Date().getFullYear()} {APP_NAME} · Toate drepturile rezervate.</span>
            <Link href="/confidentialitate" className="hover:text-white">
              Politica de confidențialitate
            </Link>
            <Link href="/termeni" className="hover:text-white">
              Termeni și condiții
            </Link>
            <Link href="/acord-parinti" className="hover:text-white">
              Acordul părinților
            </Link>
            <Link href="/contact" className="hover:text-white">
              Contact
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
