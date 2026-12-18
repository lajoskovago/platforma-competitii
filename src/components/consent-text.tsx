import Link from "next/link";
import { APP_NAME } from "@/lib/brand";
import { OPERATOR } from "@/lib/legal";

/**
 * The parental agreement (or the adult player's own), version CONSENT_VERSION.
 * Shown publicly at /acord-parinti and on the signing screen. Changing the text = new CONSENT_VERSION.
 */
export function ConsentText({ club, player }: { club?: string; player?: string }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-700 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1">
      <p>
        Subsemnatul/subsemnata, în calitate de părinte sau tutore al jucătorului
        {player ? <strong> {player}</strong> : " minor"} (ori jucătorul însuși, dacă este major), sunt de acord ca
        {club ? <strong> {club}</strong> : " clubul"} să înregistreze și să folosească în {APP_NAME} următoarele date:
      </p>
      <ul>
        <li>numele și prenumele, data nașterii, sexul, numărul de tricou, clubul și echipele;</li>
        <li>legitimația FRB (numărul, documentul sau cardul FRB eID) și licența generată de platformă;</li>
        <li>participarea la meciuri și acțiunile din foaia de joc (puncte, greșeli etc.).</li>
      </ul>
      <p>
        <strong>Date privind sănătatea:</strong> îmi dau consimțământul explicit pentru înregistrarea{" "}
        <strong>datei până la care este valabilă viza medicală</strong>, necesară pentru a participa la competiții
        conform regulamentelor FRB. Nu se încarcă documente medicale.
      </p>
      <p>Scopul: organizarea competițiilor de baschet (liste de joc, foaia de joc, verificarea legitimațiilor).</p>
      <p>
        <strong>Pe site-ul public</strong> apar doar numărul de tricou și numele scurt (de ex. „#7 A. Popescu”), alături
        de punctele și greșelile din meciuri. Data nașterii, legitimațiile și viza medicală <strong>nu</strong> sunt
        publice; le văd doar clubul, oficialii meciurilor și administratorii competiției.
      </p>
      <p>
        Datele sunt prelucrate de club și de operatorul platformei {APP_NAME} (contact:{" "}
        <a href={`mailto:${OPERATOR.email}`} className="font-semibold text-brand-700 underline">
          {OPERATOR.email}
        </a>
        ), pe baza acestui acord (art. 6 alin. 1 lit. a, art. 8 și art. 9 alin. 2 lit. a din Regulamentul (UE)
        2016/679, GDPR). Se păstrează cât timp jucătorul este înregistrat la un club; rezultatele și foile de joc ale
        meciurilor jucate rămân în arhiva competițiilor, ca istoric sportiv.
      </p>
      <p>
        Pot retrage oricând acest acord, fără a afecta ce s-a făcut până atunci, și pot cere accesul la date,
        corectarea sau ștergerea lor, prin club sau scriind la{" "}
        <a href={`mailto:${OPERATOR.email}`} className="font-semibold text-brand-700 underline">
          {OPERATOR.email}
        </a>
        . Pot depune o plângere la Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal
        (ANSPDCP, www.dataprotection.ro).
      </p>
      <p>
        Am citit{" "}
        <Link href="/confidentialitate" className="font-semibold text-brand-700 underline">
          Politica de confidențialitate
        </Link>
        , unde sunt toate detaliile.
      </p>
    </div>
  );
}
