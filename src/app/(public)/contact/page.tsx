import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, inputClass } from "@/components/ui";
import { CONTACT_TOPICS, isContactTopic } from "@/lib/contact";
import { sendContactMessage } from "./actions";

export const metadata: Metadata = {
  title: "Contact",
  description: "Scrieți-ne: FiveCourt pentru competiția sau clubul dvs., publicitate, presă sau suport.",
};

/** When the form was shown (anti-spam: bots send it within seconds). Rendered on every request. */
async function shownAt() {
  await connection();
  return Date.now();
}

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const t = await shownAt();
  const sp = await searchParams;
  const topic = isContactTopic(sp.subiect) ? sp.subiect : "";

  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-5">
      <section className="lg:col-span-2">
        <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-brand-900">Contact</h1>
        <p className="mt-2 text-slate-600">
          Scrieți-ne și vă răspundem în <strong>1–2 zile lucrătoare</strong>, pe email sau la telefon.
        </p>
        <ul className="mt-6 space-y-4 text-sm text-slate-700">
          <li>
            <div className="font-semibold text-brand-900">🏆 Organizați o competiție sau conduceți un club?</div>
            Foaie de joc digitală, scor live, nominalizări, liste L-12 și legitimații, clasamente și program, totul
            într-un singur loc. Spuneți-ne ce vă trebuie.
          </li>
          <li>
            <div className="font-semibold text-brand-900">📣 Publicitate și sponsorizare</div>
            Ajungeți la părinți, jucători, antrenori și fani de baschet.
          </li>
          <li>
            <div className="font-semibold text-brand-900">🛟 Aveți cont și ceva nu merge?</div>
            Din aplicație puteți folosi și butonul „Trimite feedback”.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-subtle bg-surface p-4 shadow-sm sm:p-6 lg:col-span-3">
        <ActionForm action={sendContactMessage} resetOnSuccess>
          <Field label="Subiect">
            <select name="topic" required defaultValue={topic} className={inputClass}>
              <option value="" disabled>
                Alegeți…
              </option>
              {Object.entries(CONTACT_TOPICS).map(([k, t]) => (
                <option key={k} value={k}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nume și prenume">
              <input name="name" required minLength={2} maxLength={120} autoComplete="name" className={inputClass} />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required maxLength={200} autoComplete="email" className={inputClass} />
            </Field>
            <Field label="Telefon (opțional)">
              <input name="phone" type="tel" maxLength={40} autoComplete="tel" className={inputClass} />
            </Field>
            <Field label="Club / organizație (opțional)">
              <input name="organisation" maxLength={200} autoComplete="organization" className={inputClass} />
            </Field>
          </div>
          <Field label="Mesaj">
            <textarea name="message" required minLength={10} maxLength={4000} rows={6} className={inputClass} />
          </Field>
          {/* anti-spam: hidden field for bots and the time the form was shown */}
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
          <input type="hidden" name="t" value={t} />
          <p className="text-xs text-slate-500">
            Folosim datele doar pentru a vă răspunde. Detalii în{" "}
            <Link href="/confidentialitate" className="underline">
              Politica de confidențialitate
            </Link>
            .
          </p>
          <SubmitButton>Trimite mesajul</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
