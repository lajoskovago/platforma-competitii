import type { Metadata } from "next";
import Link from "next/link";
import { PrizeReminder } from "@/components/prize-reminder";

export const metadata: Metadata = {
  title: "Arena",
  description:
    "Scanează codul QR de pe ecranul din sală și joacă împreună cu ceilalți fani.",
  robots: { index: false },
};

/** Fans join by scanning the QR code on the arena screen; this page only explains that. */
export default function ArenaPage() {
  return (
    <>
      <PrizeReminder />
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/fivecourt-logo-full.png"
          alt="FiveCourt"
          className="mx-auto mb-8 h-9 w-auto"
        />
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-5xl">📱</p>
          <h1 className="mt-3 text-2xl font-extrabold text-navy">
            Scanează codul din sală
          </h1>
          <p className="mt-2 text-slate-600">
            Jocul pornește de pe ecranul din sală. Deschide camera telefonului,
            scanează codul QR afișat și alege o poreclă.
          </p>
        </div>
        <Link
          href="/"
          className="mt-6 text-sm font-semibold text-navy underline"
        >
          Rezultate și echipe pe FiveCourt
        </Link>
      </main>
    </>
  );
}
