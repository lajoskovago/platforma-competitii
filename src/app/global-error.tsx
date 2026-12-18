"use client";

import "./globals.css";

/**
 * Last resort, when even the root layout fails: plain branded page with its own <html>.
 * Kept simple on purpose (no fonts or components that could fail as well).
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ro">
      <body className="flex min-h-dvh items-center justify-center bg-page px-5 text-center font-sans">
        <title>FiveCourt · Revenim imediat</title>
        <div className="w-full max-w-md rounded-2xl border border-subtle bg-surface p-6 shadow-sm">
          <p className="text-2xl font-extrabold">
            <span className="text-brand-900">Five</span>
            <span className="text-court-orange">Court</span>
          </p>
          <h1 className="mt-4 text-xl font-extrabold text-brand-900">Revenim imediat</h1>
          <p className="mt-2 text-sm text-slate-600">
            Site-ul are o problemă temporară. Încercați din nou peste câteva secunde.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-5 min-h-11 rounded-lg bg-court-orange-strong px-5 text-sm font-bold text-white"
          >
            Încearcă din nou
          </button>
        </div>
      </body>
    </html>
  );
}
