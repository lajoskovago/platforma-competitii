/**
 * Who runs the platform (the GDPR "operator") and the versions of the legal texts.
 * Change a version (the date of the text) when its content changes: users accept
 * the terms again, and new parental agreements record which text was signed.
 */
export const OPERATOR = {
  // TODO: add the legal entity (e.g. the PFA: name, CUI, registration no., address) before launch
  email: "kovago.lajos91@gmail.com",
};

/** Date of the current Terms and Privacy Policy (YYYY-MM-DD). */
export const TERMS_VERSION = "2026-12-18";
/** Date of the current parental agreement text. */
export const CONSENT_VERSION = "2026-12-18";

export const RELATIONSHIP_LABEL: Record<string, string> = {
  parent: "Părinte",
  guardian: "Tutore / reprezentant legal",
  player: "Jucătorul (major, 18+)",
};

export const formatLegalDate = (v: string) => {
  const [y, m, d] = v.split("-");
  return `${d}.${m}.${y}`;
};
