"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { CLUB_SECTIONS, DEFAULT_ACCENT, DEFAULT_PRIMARY, clubTheme, type ClubSection } from "@/lib/club-media";
import { updateClubDesign } from "./actions";

const PRESETS: [string, string, string][] = [
  ["FiveCourt", DEFAULT_PRIMARY, DEFAULT_ACCENT],
  ["Navy-roșu", "#1F2A44", "#E9453F"],
  ["Roșu-alb", "#B91C1C", "#FACC15"],
  ["Albastru", "#1D4ED8", "#F59E0B"],
  ["Verde", "#047857", "#FDE047"],
  ["Mov", "#6D28D9", "#F472B6"],
  ["Negru-galben", "#111827", "#FACC15"],
];

/** Club page colours (with a live preview of the header) and the order of its sections. */
export function DesignForm({
  clubId,
  clubName,
  logoUrl,
  primary,
  accent,
  sections,
  style,
}: {
  clubId: string;
  clubName: string;
  logoUrl: string | null;
  primary: string | null;
  accent: string | null;
  sections: string[];
  style: string;
}) {
  const [p, setP] = useState(primary ?? DEFAULT_PRIMARY);
  const [a, setA] = useState(accent ?? DEFAULT_ACCENT);
  const [st, setSt] = useState(style === "sport" ? "sport" : "classic");
  const t = clubTheme({ color_primary: p, color_accent: a });
  const shown = new Set(sections);
  // shown sections in the saved order, then the hidden ones
  const [order, setOrder] = useState<ClubSection[]>(() => [
    ...CLUB_SECTIONS.map((s) => s.key).filter((k) => shown.has(k)).sort((x, y) => sections.indexOf(x) - sections.indexOf(y)),
    ...CLUB_SECTIONS.map((s) => s.key).filter((k) => !shown.has(k)),
  ]);
  const move = (i: number, d: -1 | 1) =>
    setOrder((o) => {
      const n = [...o];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  const label = (k: ClubSection) => CLUB_SECTIONS.find((s) => s.key === k)!.label;

  return (
    <ActionForm action={updateClubDesign}>
      <input type="hidden" name="club_id" value={clubId} />

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-700">Stilul paginii</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ["classic", "Clasic", "Aerisit, colțuri rotunjite, ca restul FiveCourt."],
              ["sport", "Sport", "Ca un site de club: bară în culoarea clubului, titluri mari înalte, știri pe poze colorate, parteneri pe toată lățimea."],
            ] as const
          ).map(([value, title, text]) => (
            <label
              key={value}
              className={`flex cursor-pointer gap-2 rounded-xl border p-3 text-sm ${st === value ? "border-brand-500 bg-brand-50" : "border-slate-200 bg-white"}`}
            >
              <input type="radio" name="page_style" value={value} checked={st === value} onChange={() => setSt(value)} className="mt-0.5 h-4 w-4" />
              <span>
                <span className="font-bold text-navy">{title}</span>
                <span className="block text-xs text-slate-500">{text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div
        className={`overflow-hidden p-4 shadow-inner ${st === "sport" ? "rounded-none" : "rounded-2xl"}`}
        style={{ background: `linear-gradient(135deg, ${t.deep}, ${t.primary})`, color: t.text }}
      >
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-full w-full object-contain" />
            ) : (
              <span className="text-sm font-extrabold text-navy">{clubName.slice(0, 2).toUpperCase()}</span>
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wide uppercase" style={{ color: t.kicker }}>Club de baschet</p>
            <p className={`truncate uppercase ${st === "sport" ? "font-sport text-3xl leading-none" : "font-display text-xl font-extrabold"}`}>{clubName}</p>
          </div>
        </div>
        <span className="mt-3 inline-flex rounded-full px-3 py-1.5 text-xs font-bold" style={{ background: t.accent, color: t.onAccent }}>
          ★ Urmărește clubul
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map(([name, pp, aa]) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              setP(pp);
              setA(aa);
            }}
            className="flex min-h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold"
          >
            <span className="h-4 w-4 rounded-full" style={{ background: pp }} />
            <span className="-ml-2.5 h-4 w-4 rounded-full ring-2 ring-white" style={{ background: aa }} />
            {name}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
          <input type="color" name="color_primary" value={p} onChange={(e) => setP(e.target.value)} className="h-11 w-14 cursor-pointer rounded border border-slate-300" />
          Culoarea principală (antetul paginii, aplicația instalată)
        </label>
        <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
          <input type="color" name="color_accent" value={a} onChange={(e) => setA(e.target.value)} className="h-11 w-14 cursor-pointer rounded border border-slate-300" />
          Culoarea de accent (butoane, evidențieri)
        </label>
      </div>
      <p className="text-xs text-slate-500">Textul devine automat alb sau închis la culoare, ca să se citească bine.</p>

      <div>
        <p className="mb-1 text-sm font-medium text-slate-700">Secțiunile paginii și ordinea lor</p>
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {order.map((key, i) => (
            <div key={key} className="flex items-center gap-3 px-3 py-2">
              <span className="w-5 text-right text-sm font-bold text-slate-400 tabular-nums">{i + 1}.</span>
              <label className="flex flex-1 items-center gap-2 text-sm">
                <input type="checkbox" name={`show_${key}`} defaultChecked={shown.has(key)} className="h-4 w-4" />
                {label(key)}
              </label>
              <input type="hidden" name={`pos_${key}`} value={i + 1} />
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                aria-label={`Mută mai sus: ${label(key)}`}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-subtle-fill disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === order.length - 1}
                aria-label={`Mută mai jos: ${label(key)}`}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-subtle-fill disabled:opacity-30"
              >
                ↓
              </button>
            </div>
          ))}
        </div>
        <p className="mt-1 text-xs text-slate-500">Echipele, „Vino la baschet”, contactul și sponsorii apar mereu (în stilul Clasic, în coloana laterală).</p>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="reset_colors" className="h-4 w-4" /> Revino la culorile FiveCourt
      </label>
      <SubmitButton>Salvează aspectul</SubmitButton>
    </ActionForm>
  );
}
