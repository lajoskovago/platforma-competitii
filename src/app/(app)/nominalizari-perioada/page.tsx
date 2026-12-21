import { redirect } from "next/navigation";
import Link from "next/link";
import { AutoFilterForm } from "@/components/auto-filter-form";
import { Empty, PageTitle, buttonClass, inputClass } from "@/components/ui";
import { isNominator, requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { PLAN_MAX_DAYS, cleanPlanFilters, getNominationPlan } from "@/lib/nomination-plan";
import { PlanGrid } from "./plan-grid";

/**
 * Nominations for all games of a period at once, grouped by venue and category (a tournament),
 * like the referees' spreadsheets: one row per game, one column per position.
 */
export default async function NominationPlanPage({ searchParams }: PageProps<"/nominalizari-perioada">) {
  const user = await requireUser();
  if (!isNominator(user)) redirect(APP_HOME);
  const sp = (await searchParams) as Record<string, string | undefined>;
  const f = cleanPlanFilters(sp, user.isMaster);
  const { blocks, positions, people, warnings, cities } = await getNominationPlan(user, f);
  const count = blocks.reduce((n, b) => n + b.games.length, 0);
  const query = new URLSearchParams(
    Object.entries({ de: f.de, pana: f.pana, oras: f.oras, regiune: f.regiune, toate: f.toate ? "1" : "" }).filter(([, v]) => v),
  ).toString();
  // reset the grid's unsaved choices whenever the saved nominations change
  const gridKey = JSON.stringify(blocks.map((b) => b.games.map((g) => [g.id, g.current])));

  return (
    <>
      <PageTitle sub="Toate meciurile unei perioade, pe săli și categorii. Alegeți persoanele în tabel și salvați o singură dată.">
        Nominalizări pe perioadă
      </PageTitle>

      <AutoFilterForm className="mb-4 grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs text-slate-600">
          De la
          <input type="date" name="de" defaultValue={f.de} className={`${inputClass} mt-0.5`} />
        </label>
        <label className="text-xs text-slate-600">
          Până la (max. {PLAN_MAX_DAYS} de zile)
          <input type="date" name="pana" defaultValue={f.pana} className={`${inputClass} mt-0.5`} />
        </label>
        <label className="text-xs text-slate-600">
          Oraș
          <select name="oras" defaultValue={f.oras} className={`${inputClass} mt-0.5`}>
            <option value="">Toate orașele</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        {user.isMaster && (
          <label className="text-xs text-slate-600">
            Regiune
            <select name="regiune" defaultValue={f.regiune} className={`${inputClass} mt-0.5`}>
              <option value="">Toate regiunile</option>
              <option value="SR5">SR5</option>
              <option value="SR6">SR6</option>
            </select>
          </label>
        )}
        <label className="flex min-h-11 items-center gap-2 self-end text-sm text-slate-700">
          <input type="checkbox" name="toate" value="1" defaultChecked={f.toate} className="size-4" />
          Arbitru 3 și statisticieni
        </label>
      </AutoFilterForm>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">
          {count} meciuri în {blocks.length} {blocks.length === 1 ? "bloc" : "blocuri"} · ⚠️ = indisponibil sau alt meci
          apropiat · ✅ confirmat · ⏳ fără răspuns · ❌ refuzat
        </p>
        {count > 0 && (
          <a href={`/nominalizari-perioada/pdf?${query}`} download className={buttonClass("secondary")}>
            📄 Descarcă programul cu nominalizări (PDF)
          </a>
        )}
      </div>

      {count === 0 ? (
        <Empty>
          Niciun meci în această perioadă pentru care puteți nominaliza.{" "}
          <Link href="/meciuri" className="underline">
            Vezi toate meciurile
          </Link>
        </Empty>
      ) : (
        <PlanGrid key={gridKey} blocks={blocks} positions={positions} people={people} warnings={warnings} />
      )}
    </>
  );
}
