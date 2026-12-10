import Link from "next/link";
import { SiteNav } from "@/components/public/site-nav";
import { getCurrentUser } from "@/lib/auth";
import { APP_HOME, APP_NAME, APP_TAGLINE } from "@/lib/brand";

/** Layout of the public site (no login needed): results, standings, program and news. */
export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2 font-bold">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-600 text-base shadow-sm">🏀</span>
            <span className="leading-tight">
              {APP_NAME}
              <span className="block text-[11px] font-normal text-slate-500">{APP_TAGLINE}</span>
            </span>
          </Link>
          <SiteNav variant="desktop" />
          <Link
            href={user ? APP_HOME : "/login"}
            className="shrink-0 rounded-full bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-orange-700"
          >
            {user ? "Aplicația mea" : "Intră în cont"}
          </Link>
        </div>
        <SiteNav variant="mobile" />
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-16 sm:py-8">{children}</main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 text-sm text-slate-500 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-600 text-xs">🏀</span>
              {APP_NAME}
            </div>
            <p className="mt-2">Baschet juvenil în Regiunile 5 și 6 · campionate regionale și Campionatul Național.</p>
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
      </footer>
    </>
  );
}
