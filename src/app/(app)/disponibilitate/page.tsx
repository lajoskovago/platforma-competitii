import { redirect } from "next/navigation";
import Link from "next/link";
import { AutoFilterForm } from "@/components/auto-filter-form";
import { Chips } from "@/components/game-list";
import { Badge, Card, Empty, PageTitle, buttonClass, inputClass } from "@/components/ui";
import { isNominator, requireUser } from "@/lib/auth";
import { MAX_DAYS, cleanAvailabilityFilters, getAvailability } from "@/lib/availability";
import { APP_HOME } from "@/lib/brand";
import { formatDate } from "@/lib/format";

/** Nominators: who is available in a period and hours (table officials of a city, referees of the region). */
export default async function AvailabilityPage({ searchParams }: PageProps<"/disponibilitate">) {
  const user = await requireUser();
  if (!isNominator(user)) redirect(APP_HOME);
  const sp = (await searchParams) as Record<string, string | undefined>;
  const f = cleanAvailabilityFilters(sp, user.isMaster);
  const { days, cities, region, hours } = await getAvailability(f, user.region);

  const query = (over: Record<string, string>) => {
    const p = new URLSearchParams(
      Object.entries({ de: f.de, pana: f.pana, ora_de: f.oraDe, ora_pana: f.oraPana, tip: f.tip, oras: f.oras, regiune: f.regiune, ...over }).filter(
        ([k, v]) => v && !(k === "tip" && v === "toti"),
      ),
    );
    return p.toString();
  };

  return (
    <>
      <PageTitle sub={`Cine poate fi nominalizat: oficialii de masă din oraș și arbitrii din ${region || "toate regiunile"}`}>
        Disponibilitate
      </PageTitle>
      <p className="-mt-2 mb-3 text-sm">
        <Link href="/indisponibilitati" className="text-brand-700 underline">
          Vezi indisponibilitățile ›
        </Link>
      </p>

      <Chips
        items={[
          { key: "toti", label: "Toți" },
          { key: "masa", label: "Oficiali de masă" },
          { key: "arbitri", label: "Arbitri" },
        ]}
        active={f.tip}
        href={(k) => `/disponibilitate?${query({ tip: k })}`}
      />
      <AutoFilterForm className="mb-4 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
        {f.tip !== "toti" && <input type="hidden" name="tip" value={f.tip} />}
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="mb-1 text-xs text-slate-600">Perioada (max. {MAX_DAYS} de zile)</legend>
          <label className="text-xs text-slate-600">
            De la
            <input type="date" name="de" defaultValue={f.de} className={`${inputClass} mt-0.5`} />
          </label>
          <label className="text-xs text-slate-600">
            Până la
            <input type="date" name="pana" defaultValue={f.pana} className={`${inputClass} mt-0.5`} />
          </label>
        </fieldset>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="mb-1 text-xs text-slate-600">Orele (gol = toată ziua)</legend>
          <label className="text-xs text-slate-600">
            De la ora
            <input type="time" name="ora_de" defaultValue={f.oraDe} className={`${inputClass} mt-0.5`} />
          </label>
          <label className="text-xs text-slate-600">
            Până la ora
            <input type="time" name="ora_pana" defaultValue={f.oraPana} className={`${inputClass} mt-0.5`} />
          </label>
        </fieldset>
        <div className={`grid gap-2 ${user.isMaster ? "grid-cols-2" : "grid-cols-1"}`}>
          {f.tip !== "arbitri" && (
            <select name="oras" defaultValue={f.oras} aria-label="Orașul oficialilor de masă" className={inputClass}>
              <option value="">Oficiali de masă: toate orașele</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  Oficiali de masă din {c}
                </option>
              ))}
            </select>
          )}
          {user.isMaster && (
            <select name="regiune" defaultValue={f.regiune} aria-label="Regiune" className={inputClass}>
              <option value="">Toate regiunile</option>
              <option value="SR5">SR5</option>
              <option value="SR6">SR6</option>
            </select>
          )}
        </div>
      </AutoFilterForm>

      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Ore: {hours}</p>
        <a href={`/disponibilitate/pdf?${query({})}`} download className={buttonClass("secondary")}>
          📄 Descarcă PDF
        </a>
      </div>

      <div className="space-y-4">
        {days.map((d) => (
          <section key={d.day}>
            <h2 className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-semibold text-brand-900">
              <span className="capitalize">{formatDate(d.day)}</span>
              <span className="text-xs font-normal text-slate-500">
                {d.available.length} disponibili{d.unavailableCount > 0 && ` · ${d.unavailableCount} indisponibili`}
              </span>
            </h2>
            {d.available.length === 0 ? (
              <Empty>Nimeni disponibil.</Empty>
            ) : (
              <Card className="divide-y divide-slate-100 p-0!">
                {d.available.map((p) => (
                  <div key={p.id} className="px-4 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{p.full_name || "—"}</span>
                      <span className="flex flex-wrap gap-1">
                        {p.is_referee && <Badge tone="green">arbitru</Badge>}
                        {p.is_table_official && <Badge tone="blue">oficial</Badge>}
                        {p.city && <Badge>📍 {p.city}</Badge>}
                      </span>
                    </div>
                    {p.games.length > 0 && <div className="mt-0.5 text-xs text-slate-600">Deja nominalizat: {p.games.join(", ")}</div>}
                  </div>
                ))}
              </Card>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
