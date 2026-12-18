import { redirect } from "next/navigation";
import { AutoFilterForm } from "@/components/auto-filter-form";
import Link from "next/link";
import { GameList } from "@/components/game-list";
import { PageTitle, buttonClass } from "@/components/ui";
import { hasStreamRole, isNominator, requireUser } from "@/lib/auth";
import { getGymCities, listGames } from "@/lib/queries";
import { APP_HOME } from "@/lib/brand";
import { NominationTodo } from "@/components/nomination-todo";
import { getNominationTodo } from "@/lib/nomination-alerts";

/** All visible games with filters (city, period, type) and PDF export. */
export default async function GamesPage({ searchParams }: PageProps<"/meciuri">) {
  const user = await requireUser();
  if (!user.isOfficial && !user.isAdmin && !isNominator(user) && !hasStreamRole(user)) redirect(APP_HOME);
  const sp = (await searchParams) as Record<string, string | undefined>;
  const tip = sp.tip ?? "";
  const cand = sp.cand ?? "upcoming";
  const oras = sp.oras ?? "";
  const de = sp.de ?? "";
  const pana = sp.pana ?? "";
  const hasDates = !!(de || pana);

  const [games, cities] = await Promise.all([
    listGames({
      competition: tip === "regional" || tip === "national" || tip === "friendly" || tip === "international" ? tip : undefined,
      when: cand === "past" ? "past" : "upcoming",
      city: oras || undefined,
      from: de || undefined,
      to: pana || undefined,
    }),
    getGymCities(),
  ]);

  const params = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const all = { tip, cand: hasDates ? "" : cand, oras, de, pana, ...over };
    for (const [k, v] of Object.entries(all)) if (v && !(k === "cand" && v === "upcoming")) p.set(k, v);
    return p.toString();
  };
  const href = (over: Record<string, string>) => {
    const s = params(over);
    return s ? `/meciuri?${s}` : "/meciuri";
  };
  const pdfHref = `/meciuri/pdf?${params({})}`;

  const todo = isNominator(user) ? await getNominationTodo(user) : [];
  const field = "min-h-11 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none lg:min-h-9";

  return (
    <>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="[&>div]:mb-0">
          <PageTitle sub="Campionate regionale, Campionatul Național și meciuri amicale">Meciuri</PageTitle>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-500 tabular-nums">
            {games.length} {games.length === 1 ? "meci" : "meciuri"}
            {oras && ` în ${oras}`}
          </span>
          {games.length > 0 && (
            <a href={pdfHref} className={buttonClass("secondary")} download>
              📄 Descarcă PDF
            </a>
          )}
        </div>
      </div>

      {/* computers: games on the left, "De rezolvat" in a sticky column on the right; phones: one column */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
        {todo.length > 0 && (
          <aside className="lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
            <NominationTodo
              items={todo}
              scope={`Arbitri: toate meciurile din ${user.region ?? "regiune"}. Oficiali de masă: ${
                user.city ? `meciurile din ${user.city}` : "completați orașul în cont ca să le vedeți"
              }.`}
            />
          </aside>
        )}

        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {/* one toolbar: type, period, city and dates; wraps on narrow screens */}
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-subtle bg-surface p-2 shadow-sm">
            <Segmented
              label="Tip"
              items={[
                { key: "", label: "Toate" },
                { key: "regional", label: "Regional" },
                { key: "national", label: "Național" },
                { key: "friendly", label: "Amicale" },
                { key: "international", label: "Internațional" },
              ]}
              active={tip}
              href={(k) => href({ tip: k })}
            />
            {!hasDates && (
              <Segmented
                label="Perioadă"
                items={[
                  { key: "upcoming", label: "Următoare" },
                  { key: "past", label: "Trecute" },
                ]}
                active={cand}
                href={(k) => href({ cand: k })}
              />
            )}
            <AutoFilterForm className="flex w-full flex-wrap items-center gap-2 sm:w-auto" showClear={!!(oras || de || pana)}>
              {tip && <input type="hidden" name="tip" value={tip} />}
              {!hasDates && cand !== "upcoming" && <input type="hidden" name="cand" value={cand} />}
              <select name="oras" defaultValue={oras} aria-label="Oraș" className={`${field} w-full sm:w-auto`}>
                <option value="">Toate orașele</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <label className="flex min-w-36 flex-1 items-center gap-1.5 text-xs text-slate-600 sm:flex-none">
                De la
                <input type="date" name="de" defaultValue={de} className={`${field} min-w-0 flex-1`} />
              </label>
              <label className="flex min-w-36 flex-1 items-center gap-1.5 text-xs text-slate-600 sm:flex-none">
                Până la
                <input type="date" name="pana" defaultValue={pana} className={`${field} min-w-0 flex-1`} />
              </label>
            </AutoFilterForm>
          </div>

          <GameList games={games} empty="Niciun meci pentru filtrele alese." />
        </div>
      </div>
    </>
  );
}

/** A compact group of filter links (one is selected). */
function Segmented({
  label,
  items,
  active,
  href,
}: {
  label: string;
  items: { key: string; label: string }[];
  active: string;
  href: (key: string) => string;
}) {
  return (
    <nav aria-label={label} className="no-scrollbar flex max-w-full overflow-x-auto rounded-xl bg-slate-100 p-0.5">
      {items.map((i) => (
        <Link
          key={i.key}
          href={href(i.key)}
          aria-current={active === i.key ? "true" : undefined}
          className={`flex min-h-10 items-center rounded-lg px-3 text-sm whitespace-nowrap transition lg:min-h-8 ${
            active === i.key ? "bg-brand-900 font-semibold text-white shadow-sm" : "text-slate-700 hover:bg-white"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
