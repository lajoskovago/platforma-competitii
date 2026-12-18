import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { CourtBackdrop } from "@/components/court-backdrop";

/** Branded full-page message (404, errors): logo, court lines, a title, text and buttons. */
export function StatusPage({
  code,
  title,
  children,
  actions,
}: {
  code?: string;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center bg-page px-5 py-12 text-center">
      <CourtBackdrop />
      <Link href="/" className="mb-8" aria-label="FiveCourt, pagina principală">
        <BrandLogo size={36} />
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-subtle bg-surface p-6 shadow-sm">
        {code && <p className="text-5xl font-extrabold tracking-tight text-court-orange tabular-nums">{code}</p>}
        <h1 className="mt-2 text-xl font-extrabold text-brand-900">{title}</h1>
        <div className="mt-2 text-sm text-slate-600">{children}</div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>
      </div>
    </div>
  );
}

export const primaryButton =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-court-orange-strong px-5 text-sm font-bold text-white hover:bg-court-orange-strong-hover";
export const secondaryButton =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-brand-900 bg-surface px-5 text-sm font-semibold text-brand-900 hover:bg-subtle-fill";
