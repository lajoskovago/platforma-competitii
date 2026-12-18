import type { CurrentUser } from "@/lib/auth";

/** Owner, or an organiser admin / referee-nominations manager: creates exams, sees results. */
export function quizManagerOrganisers(user: CurrentUser): string[] {
  if (user.isMaster) return ["SR5", "SR6"];
  return [
    ...new Set(
      user.orgRoles
        .filter((r) => (r.role === "organiser_admin" || r.role === "nominations_referees") && r.organiser !== "NAT")
        .map((r) => r.organiser),
    ),
  ];
}

export function canUseQuiz(user: CurrentUser) {
  return user.isOfficial || quizManagerOrganisers(user).length > 0;
}

export const AUDIENCE_LABEL: Record<string, string> = {
  referees: "Arbitri",
  table: "Oficiali de masă",
  both: "Arbitri și oficiali de masă",
};

/** Article titles of the Official Basketball Rules (ROJB). */
export const ARTICLE_TITLE: Record<number, string> = {
  1: "Definiții",
  2: "Terenul de joc",
  3: "Echipamentul",
  4: "Echipele",
  5: "Jucători: accidentare și asistență",
  6: "Căpitanul",
  7: "Antrenorii",
  8: "Timpul de joc, scor egal și prelungiri",
  9: "Începutul și sfârșitul perioadelor",
  10: "Statutul mingii",
  11: "Poziția jucătorului și a arbitrului",
  12: "Mingea de arbitru și posesia alternativă",
  13: "Cum se joacă mingea",
  14: "Controlul mingii",
  15: "Jucătorul în acțiune de aruncare",
  16: "Coșul: când este marcat și valoarea lui",
  17: "Repunerea din afara terenului",
  18: "Minutul de întrerupere",
  19: "Înlocuirea",
  20: "Joc pierdut prin neprezentare",
  21: "Joc pierdut prin abandon",
  22: "Violări",
  23: "Jucător și minge în afara terenului",
  24: "Driblingul",
  25: "Pașii",
  26: "3 secunde",
  27: "Jucător marcat strâns",
  28: "8 secunde",
  29: "24 de secunde",
  30: "Minge returnată în terenul din spate",
  31: "Interferența la coș",
  32: "Greșeli",
  33: "Contactul: principii generale",
  34: "Greșeala personală",
  35: "Dubla greșeală",
  36: "Greșeala tehnică",
  37: "Greșeala nesportivă",
  38: "Greșeala descalificatoare",
  39: "Bătaia",
  40: "5 greșeli ale unui jucător",
  41: "Greșeli de echipă: penalizare",
  42: "Situații speciale",
  43: "Aruncări libere",
  44: "Erori care pot fi corectate",
  45: "Arbitrii, oficialii de masă și comisarul",
  46: "Arbitrul principal",
  47: "Arbitrii: îndatoriri și drepturi",
  48: "Scorerul și asistentul",
  49: "Cronometrorul",
  50: "Operatorul de 24 de secunde",
};

export function articleLabel(a: number) {
  return ARTICLE_TITLE[a] ? `Art. ${a} – ${ARTICLE_TITLE[a]}` : `Art. ${a}`;
}

/** "24,25,29" -> [24, 25, 29] */
export function parseArticles(v: string | undefined | null): number[] {
  return [...new Set((v ?? "").split(",").map((x) => parseInt(x, 10)).filter((n) => n >= 1 && n <= 60))].sort((a, b) => a - b);
}

export function percent(correct: number, total: number) {
  return total ? Math.round((correct / total) * 100) : 0;
}

export type AttemptItem = {
  ord: number;
  code: string;
  text_ro: string;
  text_en: string | null;
  articles: number[];
  answer: boolean | null;
  correct: boolean | null;
  explanation: string | null;
};

export type Attempt = {
  id: string;
  exam: { id: string; title: string; pass_percent: number; closes_at: string; duration_minutes: number };
  person: string;
  started_at: string;
  deadline: string;
  submitted_at: string | null;
  finished: boolean;
  revealed: boolean;
  correct: number | null;
  total: number;
  items: AttemptItem[];
};
