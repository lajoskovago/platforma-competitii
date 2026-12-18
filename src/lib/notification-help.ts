/** Client-side helpers for the notification boxes: say "telefon" only on phones, and how to unblock on this device. */

export function isPhone() {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/** "pe telefon" / "pe calculator" for the current device. */
export function deviceWord() {
  return isPhone() ? "telefon" : "calculator";
}

/** Steps to allow notifications again after they were blocked, for this browser / device. */
export function unblockSteps() {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return "Deschideți Setări → Notificări → FiveCourt și porniți „Permite notificări”, apoi redeschideți aplicația.";
  if (/Android/.test(ua))
    return "În Chrome: meniul ⋮ → Setări → Setări site → Notificări, scoateți site-ul din lista „Blocate”, apoi reîncărcați pagina.";
  if (/Firefox\//.test(ua))
    return "Apăsați iconița de lângă adresă → la „Trimite notificări” apăsați ✕ (ștergeți blocarea), apoi reîncărcați pagina și activați din nou.";
  if (/Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua))
    return "În Safari: meniul Safari → Setări → Site-uri web → Notificări, alegeți „Permite” pentru acest site, apoi reîncărcați pagina.";
  return "Apăsați iconița din stânga adresei (lacătul / reglajele) → Notificări → Permite, apoi reîncărcați pagina. Dacă tot nu merg, verificați și setările de notificări ale sistemului (pe Mac: Setări sistem → Notificări → browserul).";
}
