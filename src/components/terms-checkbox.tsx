/** Required checkbox: the user accepts the Terms and the Privacy Policy (opened in a new tab). */
export function TermsCheckbox() {
  return (
    <label className="flex items-start gap-2.5 text-sm text-slate-700">
      <input type="checkbox" name="terms" required className="mt-0.5 size-5 shrink-0 accent-brand-700" />
      <span>
        Am citit și accept{" "}
        <a href="/termeni" target="_blank" className="font-semibold text-brand-700 underline">
          Termenii și condițiile
        </a>{" "}
        și{" "}
        <a href="/confidentialitate" target="_blank" className="font-semibold text-brand-700 underline">
          Politica de confidențialitate
        </a>
        .
      </span>
    </label>
  );
}
