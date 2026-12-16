import Link from "next/link";
import { SiteNav } from "@/components/public/site-nav";
import { getCurrentUser } from "@/lib/auth";
import { APP_HOME, APP_NAME } from "@/lib/brand";
import { BrandLogo, TricolourStripe } from "@/components/brand-logo";
import { OPERATOR } from "@/lib/legal";

/** Layout of the public site (no login needed): results, standings, program and news. */
export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  return (
    <>
      <header className="sticky top-0 z-20 bg-brand-900 text-white shadow-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/" aria-label={APP_NAME} className="min-w-0">
            <BrandLogo tone="light" />
          </Link>
          <SiteNav variant="desktop" />
          <Link
            href={user ? APP_HOME : "/login"}
            className="shrink-0 rounded-lg bg-accent-400 px-4 py-2 text-sm font-bold text-brand-900 shadow-sm hover:bg-accent-300"
          >
            {user ? "Aplicația mea" : "Intră în cont"}
          </Link>
        </div>
        <SiteNav variant="mobile" />
        <TricolourStripe />
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-16 sm:py-8">{children}</main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 text-sm text-slate-500 sm:grid-cols-3">
          <div>
            <BrandLogo size={30} />
            <p className="mt-3">Baschet juvenil · campionate regionale și Campionatul Național.</p>
          </div>
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-800">Competiții</div>
            <Link href="/regional" className="block hover:text-slate-800">
              Campionate regionale
            </Link>
            <Link href="/campionatul-national" className="block hover:text-slate-800">
              Campionatul Național
            </Link>
            <Link href="/program" className="block hover:text-slate-800">
              Program și rezultate
            </Link>
            <Link href="/stiri" className="block hover:text-slate-800">
              Știri
            </Link>
            <Link href="/urmaresc" className="block hover:text-slate-800">
              ⭐ Notificări pentru echipa ta
            </Link>
          </div>
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-800">Pentru cluburi și oficiali</div>
            <Link href="/inregistrare-antrenori" className="block hover:text-slate-800">
              Înregistrare antrenori și cluburi
            </Link>
            <Link href="/inregistrare-oficiali" className="block hover:text-slate-800">
              Înregistrare arbitri și oficiali
            </Link>
            <Link href={user ? APP_HOME : "/login"} className="block hover:text-slate-800">
              {user ? "Aplicația mea" : "Intră în cont"}
            </Link>
          </div>
        </div>
        <div className="border-t border-slate-100">
          <div className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-1 px-4 py-4 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} {APP_NAME}</span>
            <Link href="/confidentialitate" className="hover:text-slate-800">
              Politica de confidențialitate
            </Link>
            <Link href="/termeni" className="hover:text-slate-800">
              Termeni și condiții
            </Link>
            <Link href="/acord-parinti" className="hover:text-slate-800">
              Acordul părinților
            </Link>
            <a href={`mailto:${OPERATOR.email}`} className="hover:text-slate-800">
              Contact
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
