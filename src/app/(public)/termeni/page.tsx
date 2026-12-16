import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/components/public/legal-doc";
import { APP_NAME } from "@/lib/brand";
import { OPERATOR, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: `Termeni și condiții · ${APP_NAME}` };

export default function TermsPage() {
  return (
    <LegalDoc title="Termeni și condiții" version={TERMS_VERSION}>
      <h2>1. Despre platformă</h2>
      <p>
        {APP_NAME} este o platformă pentru organizarea competițiilor de baschet: grupe și program, rezultate și
        clasamente, foaia de joc digitală, liste de jucători, legitimații, nominalizări și decontul oficialilor.
        Contact: <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>.
      </p>

      <h2>2. Site-ul public</h2>
      <p>
        Rezultatele, clasamentele, programul, scorurile live și știrile pot fi consultate de oricine, fără cont.
        Informațiile sunt furnizate „ca atare”: rezultatele oficiale sunt cele validate de organizatorul competiției
        conform regulamentelor FRB. Notificările pentru echipele urmărite sunt un serviciu gratuit, fără garanția
        livrării.
      </p>

      <h2>3. Contul</h2>
      <ul>
        <li>Contul este personal. Nu împrumutați parola; sunteți responsabil pentru acțiunile făcute din contul dvs.</li>
        <li>Datele din profil trebuie să fie reale și actualizate.</li>
        <li>
          Excepție: la masa oficială, alte persoane (antrenori, arbitri, medic) pot semna foaia de joc pe telefonul
          oficialului care o completează, fiecare pe rândul său.
        </li>
        <li>Vă puteți șterge contul oricând din „Contul meu”.</li>
      </ul>

      <h2>4. Responsabilitățile cluburilor și antrenorilor</h2>
      <ul>
        <li>
          Introduceți doar jucători pentru care clubul are acordul părintelui sau al tutorelui (ori al jucătorului
          major). Acordul se poate semna în platformă, pe telefonul antrenorului; textul lui este public, la{" "}
          <Link href="/acord-parinti">Acordul părinților</Link>.
        </li>
        <li>
          Răspundeți de corectitudinea datelor introduse: date de naștere, viza medicală, legitimații și listele de
          jucători pentru meciuri.
        </li>
        <li>
          Documentele încărcate (legitimații, licențe) trebuie să fie autentice și să conțină doar ce este necesar.
        </li>
      </ul>

      <h2>5. Foaia de joc digitală</h2>
      <p>
        Foaia de joc digitală este completată de oficialii de masă, după modelul foii FIBA. Semnăturile desenate pe
        ecran confirmă lista de jucători (antrenorii) și foaia finală (oficialii și arbitrii). Orice modificare după
        semnare anulează semnăturile afectate. Regulamentele oficiale ale competiției au întâietate în caz de
        neconcordanță.
      </p>

      <h2>6. Utilizare interzisă</h2>
      <ul>
        <li>accesarea datelor altor cluburi sau persoane fără drept ori încercarea de a ocoli restricțiile;</li>
        <li>introducerea de date false sau a datelor unor persoane fără temei;</li>
        <li>copierea automată a datelor sau folosirea lor în alt scop decât competițiile.</li>
      </ul>
      <p>Putem suspenda conturile care încalcă aceste reguli.</p>

      <h2>7. Disponibilitate și răspundere</h2>
      <p>
        Ne străduim ca platforma să funcționeze permanent, dar pot apărea întreruperi. Foaia de joc păstrează acțiunile
        pe telefon dacă internetul cade și le trimite la revenire; pentru siguranță, organizatorii pot avea la masă și
        o foaie de joc pe hârtie. În limitele legii, nu răspundem pentru pierderi indirecte cauzate de indisponibilitate.
      </p>

      <h2>8. Date personale</h2>
      <p>
        Modul în care prelucrăm datele personale este descris în{" "}
        <Link href="/confidentialitate">Politica de confidențialitate</Link>.
      </p>

      <h2>9. Modificări și legea aplicabilă</h2>
      <p>
        Putem actualiza acești termeni; utilizatorii cu cont îi vor accepta din nou la prima intrare după modificare.
        Se aplică legea română.
      </p>
    </LegalDoc>
  );
}
