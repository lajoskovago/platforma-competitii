import type { Metadata } from "next";
import { ConsentText } from "@/components/consent-text";
import { LegalDoc } from "@/components/public/legal-doc";
import { APP_NAME } from "@/lib/brand";
import { CONSENT_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: `Acordul părinților · ${APP_NAME}` };

/** The text parents sign on the coach's phone, public so they can read it in advance. */
export default function ParentalAgreementPage() {
  return (
    <LegalDoc title="Acordul părinților" version={CONSENT_VERSION}>
      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        Acesta este textul pe care părintele sau tutorele îl semnează pe telefonul antrenorului, pentru fiecare
        jucător. Jucătorii majori îl semnează ei înșiși.
      </p>
      <ConsentText />
    </LegalDoc>
  );
}
