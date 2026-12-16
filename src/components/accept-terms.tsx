"use client";

import { useActionState, useEffect } from "react";
import { SubmitButton } from "@/components/action-form";
import { TermsCheckbox } from "@/components/terms-checkbox";
import { Card } from "@/components/ui";
import { acceptTerms } from "@/app/(app)/cont/actions";

/** Shown instead of the app until the user accepts the current Terms and Privacy Policy. */
export function AcceptTerms({ again }: { again: boolean }) {
  const [state, action] = useActionState(acceptTerms, {});
  // a full reload: the gate lives in the layout, which the router may keep from its cache
  useEffect(() => {
    if (state.ok) window.location.reload();
  }, [state]);

  return (
    <div className="mx-auto max-w-md py-6">
      <h1 className="font-display text-2xl font-bold uppercase text-brand-900">
        {again ? "Termenii au fost actualizați" : "Înainte de a continua"}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        {again
          ? "Am actualizat Termenii și Politica de confidențialitate. Vă rugăm să le citiți și să le acceptați."
          : "Platforma prelucrează date ale sportivilor, multe dintre ele ale unor minori. Vă rugăm să citiți și să acceptați Termenii și Politica de confidențialitate."}
      </p>
      <Card className="mt-4">
        <form action={action} className="space-y-4">
          <TermsCheckbox />
          <SubmitButton>{state.ok ? "Se încarcă…" : "Continuă"}</SubmitButton>
          {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        </form>
      </Card>
    </div>
  );
}
