import type { ReactNode } from "react";
import { formatLegalDate } from "@/lib/legal";

/** Layout of a legal text (privacy policy, terms, parental agreement). */
export function LegalDoc({ title, version, children }: { title: string; version: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-brand-900">{title}</h1>
      <p className="mt-1 text-sm text-slate-500">Ultima actualizare: {formatLegalDate(version)}</p>
      <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-slate-700 [&_a]:font-semibold [&_a]:text-brand-700 [&_a]:underline [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">
        {children}
      </div>
    </article>
  );
}
