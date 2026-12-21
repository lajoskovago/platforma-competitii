import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/components/public/legal-doc";
import { APP_NAME } from "@/lib/brand";
import { OPERATOR, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: `Politica de confidențialitate` };

export default function PrivacyPage() {
  const mail = <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>;
  return (
    <LegalDoc title="Politica de confidențialitate" version={TERMS_VERSION}>
      <p>
        Această politică explică ce date personale prelucrează {APP_NAME} (denumită în continuare „platforma”), de ce,
        cât timp le păstrăm și ce drepturi aveți. O parte importantă a datelor privește sportivi minori, de aceea le
        tratăm cu grijă deosebită.
      </p>

      <h2>1. Cine prelucrează datele</h2>
      <p>
        Platforma {APP_NAME} („noi”) răspunde de datele prelucrate prin platformă. Ne puteți scrie pentru orice întrebare sau cerere
        privind datele personale la {mail}.
      </p>
      <p>
        Datele jucătorilor sunt introduse de cluburile lor. Fiecare club răspunde de existența acordului părinților
        (sau al jucătorului major) pentru datele pe care le introduce; acordul se poate semna direct în platformă.
      </p>

      <h2>2. Ce date prelucrăm</h2>
      <ul>
        <li>
          <strong>Utilizatori cu cont</strong> (antrenori, administratori de club, arbitri, oficiali de masă,
          administratori): nume, email, telefon, oraș, regiune, rolurile în platformă; pentru antrenori, licența și
          carnetul de antrenor încărcate; pentru arbitri și oficiali, nominalizările, indisponibilitățile, sumele
          cuvenite (decont) și rezultatele la examenele de regulament (răspunsurile date și punctajul; autoevaluarea
          nu se salvează).
        </li>
        <li>
          <strong>Jucători</strong>: nume și prenume, data nașterii, sexul, numărul de tricou, clubul și echipele,
          licența generată de platformă, numărul și documentul legitimației FRB, linkul cardului FRB eID și datele
          citite de pe acesta (fără CNP), <strong>data până la care este valabilă viza medicală</strong>, prezența în
          meciuri și acțiunile din foaia de joc (puncte, greșeli, time-out-uri).
        </li>
        <li>
          <strong>Foaia de joc</strong>: numele oficialilor, antrenorilor și ale medicului, semnăturile desenate pe
          ecran și ștampila medicului.
        </li>
        <li>
          <strong>Acordul părinților</strong>: numele părintelui sau tutorelui, relația cu jucătorul, telefonul
          (opțional), semnătura și data.
        </li>
        <li>
          <strong>Vizitatori care urmăresc o echipă</strong>: adresa tehnică de notificare a dispozitivului și echipele
          urmărite. Nu cerem nume sau email.
        </li>
        <li>
          <strong>Formularul de contact</strong>: numele, emailul, telefonul și organizația (opționale), mesajul și o
          amprentă anonimizată a conexiunii (pentru limitarea mesajelor nedorite). Le folosim doar pentru a vă răspunde.
        </li>
      </ul>
      <p>
        <strong>Nu colectăm CNP-ul</strong> și nu păstrăm documente medicale, ci doar data de valabilitate a vizei
        medicale.
      </p>

      <h2>3. De ce și pe ce temei</h2>
      <ul>
        <li>
          <strong>Organizarea competițiilor</strong> (grupe, program, nominalizări, foaia de joc, liste de jucători,
          verificarea legitimațiilor): executarea contractului cu utilizatorii (art. 6 alin. 1 lit. b GDPR) și interesul
          legitim al cluburilor și al organizatorilor de a desfășura competițiile conform regulamentelor FRB (art. 6
          alin. 1 lit. f).
        </li>
        <li>
          <strong>Datele jucătorilor minori</strong>: acordul părintelui sau al tutorelui (art. 6 alin. 1 lit. a, art. 8
          GDPR), respectiv al jucătorului, dacă este major.
        </li>
        <li>
          <strong>Valabilitatea vizei medicale</strong> (dată privind sănătatea): consimțământul explicit al
          părintelui, tutorelui sau al jucătorului major (art. 9 alin. 2 lit. a GDPR), dat prin acordul semnat.
        </li>
        <li>
          <strong>Publicarea rezultatelor</strong> (scoruri, clasamente, statistici): interesul legitim de a informa
          sportivii, familiile și publicul (art. 6 alin. 1 lit. f). Pe site-ul public, jucătorii apar doar cu numărul
          de tricou și numele scurt (de ex. „#7 A. Popescu”); data nașterii, licențele și viza medicală nu sunt
          publice.
        </li>
        <li>
          <strong>Decontul oficialilor</strong>: obligațiile legale financiar-contabile (art. 6 alin. 1 lit. c).
        </li>
        <li>
          <strong>Examenele de regulament</strong> ale arbitrilor și oficialilor de masă: interesul legitim al
          organizatorilor de a verifica pregătirea oficialilor pe care îi nominalizează (art. 6 alin. 1 lit. f).
        </li>
        <li>
          <strong>Notificări</strong>: consimțământul dat prin activarea lor; se pot opri oricând din browser sau din
          aplicație.
        </li>
      </ul>

      <h2>4. Cine vede datele</h2>
      <ul>
        <li>Antrenorii și administratorii clubului văd jucătorii clubului lor.</li>
        <li>
          Arbitrii și oficialii de masă văd lista jucătorilor și legitimațiile pentru meciurile la care sunt implicați.
        </li>
        <li>Administratorii regionali și administratorul platformei, pentru organizare și suport.</li>
        <li>
          Rezultatele unui examen de regulament le văd doar persoana care l-a dat, responsabilii cu arbitrii din
          regiunea ei și administratorul platformei. Nu sunt publice.
        </li>
        <li>Publicul vede doar rezultatele, clasamentele și datele afișate pe site-ul public (punctul 3).</li>
      </ul>
      <p>
        Folosim următorii furnizori, care prelucrează date doar pentru funcționarea platformei: Supabase (baza de date,
        autentificarea și emailurile de cont, servere în Frankfurt, UE), Render (găzduirea aplicației, Frankfurt, UE),
        serviciile de notificări ale browserelor (Google, Apple, Mozilla, Microsoft), Umami (statistici anonime de
        vizitare, punctul 6). Paginile meciurilor pot include
        transmisiuni YouTube, încărcate în modul de confidențialitate sporită (fără cookie-uri până la pornirea
        videoclipului). Cardurile FRB eID se citesc de pe pagina oficială a acestora. Nu vindem date și nu le folosim
        pentru publicitate.
      </p>

      <h2>5. Cât timp păstrăm datele</h2>
      <ul>
        <li>Contul: cât timp este activ; la ștergerea contului, datele lui se șterg.</li>
        <li>
          Jucătorii: cât timp sunt înregistrați la un club. Clubul îi poate șterge oricând; la cererea părintelui, îi
          ștergem noi.
        </li>
        <li>
          Rezultatele, clasamentele și foile de joc finalizate rămân în arhiva competițiilor, ca istoric sportiv.
        </li>
        <li>Datele de decont: termenele prevăzute de legislația financiar-contabilă.</li>
        <li>
          Rezultatele examenelor de regulament: până când organizatorul șterge examenul sau până la ștergerea
          contului.
        </li>
        <li>Acordurile retrase: păstrăm data retragerii, ca dovadă.</li>
        <li>Mesajele din formularul de contact: cel mult 2 ani de la ultimul schimb de mesaje.</li>
      </ul>

      <h2>6. Cookie-uri</h2>
      <p>
        Folosim doar cookie-urile strict necesare autentificării (păstrarea sesiunii după ce intrați în cont). Nu
        folosim cookie-uri de analiză sau de publicitate, de aceea nu afișăm un banner de cookie-uri. Foaia de joc
        păstrează temporar acțiunile în memoria browserului, ca să nu se piardă dacă internetul cade în timpul meciului.
        Mini-jocurile păstrează recordul personal doar în memoria telefonului sau a calculatorului; nu se trimite nimic
        la server.
      </p>
      <p>
        Pentru a ști câți vizitatori are site-ul și ce funcții folosesc, folosim Umami, un serviciu de statistici fără
        cookie-uri. Se înregistrează doar pagina vizitată (fără identificatorii meciurilor, echipelor sau persoanelor din
        adresă), tipul de dispozitiv și browser, țara și pagina de unde ați venit, plus câteva acțiuni (de exemplu „am
        distribuit pe WhatsApp”). Nu se înregistrează numele, adresa IP completă sau ce scrieți în formulare, iar datele
        nu pot fi legate de o persoană. Temeiul este interesul nostru legitim de a îmbunătăți platforma.
      </p>

      <h2>7. Drepturile dumneavoastră</h2>
      <p>
        Aveți dreptul de acces, rectificare, ștergere, restricționare, portabilitate și opoziție, precum și dreptul de a
        retrage oricând acordul dat (fără a afecta prelucrarea făcută până atunci). Pentru datele unui jucător minor,
        drepturile se exercită de părinte sau tutore. Scrieți-ne la {mail}; răspundem în cel mult o lună. Vă puteți
        șterge singur contul din „Contul meu”.
      </p>
      <p>
        Puteți depune o plângere la Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal
        (ANSPDCP), <a href="https://www.dataprotection.ro">www.dataprotection.ro</a>.
      </p>

      <h2>8. Securitate</h2>
      <p>
        Accesul la date este limitat pe roluri, verificat direct în baza de date. Documentele (legitimații, licențe)
        sunt păstrate privat și se deschid doar prin linkuri temporare, pentru persoanele care au dreptul să le vadă.
      </p>

      <h2>9. Modificări</h2>
      <p>
        Dacă modificăm această politică, actualizăm data de mai sus și le cerem utilizatorilor cu cont să o accepte din
        nou. Vezi și <Link href="/termeni">Termenii și condițiile</Link> și{" "}
        <Link href="/acord-parinti">acordul părinților</Link>.
      </p>
    </LegalDoc>
  );
}
