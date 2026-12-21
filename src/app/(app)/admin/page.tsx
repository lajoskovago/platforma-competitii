import Link from "next/link";
import { AutoFilterForm } from "@/components/auto-filter-form";
import { Badge, Card, PageTitle, buttonClass } from "@/components/ui";
import { GROUP_STATUS, formatDateRange } from "@/lib/format";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { inputClass } from "@/components/ui";
import { getRegionSettings, requireAdmin } from "@/lib/auth";
import { formatUntilDay, isoToBucharest } from "@/lib/format";
import { GROUP_FILTER_KEYS, getGroupsListing, readGroupFilters, type GroupFilters, type ListedGroup } from "@/lib/groups-listing";
import { getAutoConfirmUntil } from "@/lib/queries";
import { setAutoConfirm, setRegionNominations } from "./actions";
import { EidBackfill } from "./eid-backfill";

const FILTERS = [
  { key: "", label: "Toate" },
  { key: "conflict", label: "De decis" },
  { key: "no_proposal", label: "Fără organizator" },
  { key: "waiting", label: "În așteptare" },
  { key: "confirmed", label: "Confirmate" },
  { key: "scheduled", label: "Cu program" },
  { key: "finished", label: "Încheiate" },
];

export default async function AdminGroupsPage({ searchParams }: PageProps<"/admin">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const f = readGroupFilters((k) => sp[k]);
  const me = await requireAdmin();
  const autoUntil = await getAutoConfirmUntil();
  const { all, rows, counts, cities, categories, tournaments } = await getGroupsListing(f);
  const manyTournaments = tournaments.length > 1;

  const query = (over: Partial<GroupFilters>) => {
    const p = new URLSearchParams();
    for (const k of GROUP_FILTER_KEYS) {
      const v = over[k] ?? f[k];
      if (v) p.set(k, v);
    }
    return p.toString();
  };
  const href = (over: Partial<GroupFilters>) => {
    const q = query(over);
    return q ? `/admin?${q}` : "/admin";
  };
  const byDate = f.sort !== "grupa";
  const sections = rows.reduce<{ heading: string; groups: ListedGroup[] }[]>((acc, g) => {
    const heading = byDate
      ? g.host
        ? formatDateRange(g.host.start_date, g.host.end_date)
        : "Fără dată stabilită"
      : `${g.category_name ?? ""}${manyTournaments ? ` · ${g.tournament_name}` : ""}`;
    const last = acc[acc.length - 1];
    if (last?.heading === heading) last.groups.push(g);
    else acc.push({ heading, groups: [g] });
    return acc;
  }, []);
  const anyFilter = !!(f.categorie || f.regiune || f.oras || f.de || f.pana || f.q || f.turneu);

  return (
    <>
      <PageTitle sub={`${all.length} grupe · ${tournaments.join(", ")}`}>Toate grupele</PageTitle>

      <Link href="/admin/turnee" className={`${buttonClass("secondary")} mb-4`}>
        Turneul 2: formează grupele ›
      </Link>

      {(autoUntil || me.isMaster) && (
        <Card className={`mb-4 ${autoUntil ? "border-emerald-300 bg-emerald-50/60" : ""}`}>
          <div className="text-sm">
            {autoUntil ? (
              <>
                ⚡ <strong>Confirmare automată activă</strong> până {formatUntilDay(autoUntil)} inclusiv: prima echipă care
                se oferă să organizeze este confirmată imediat.
              </>
            ) : (
              <>Confirmarea automată a organizatorilor este oprită (fluxul normal: acceptul celorlalte echipe).</>
            )}
          </div>
          {me.isMaster && (
            <details className="mt-2">
              <summary className="cursor-pointer py-1 text-sm font-medium text-brand-700">Modifică</summary>
              <ActionForm action={setAutoConfirm} className="mt-2 space-y-2">
                <label className="block text-sm">
                  Ultima zi cu confirmare automată
                  <input
                    name="last_day"
                    type="date"
                    defaultValue={autoUntil ? isoToBucharest(new Date(new Date(autoUntil).getTime() - 60_000).toISOString()).date : ""}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <SubmitButton>Salvează perioada</SubmitButton>
                {autoUntil && (
                  <SubmitButton variant="danger" name="stop" value="1">
                    Oprește acum
                  </SubmitButton>
                )}
              </ActionForm>
            </details>
          )}
        </Card>
      )}

      {me.isMaster && <RegionNominationsCard />}
      {me.isMaster && (
        <Card className="mb-4">
          <div className="mb-1 text-sm font-semibold">Carduri FRB eID</div>
          <p className="mb-2 text-xs text-slate-500">
            Citește codul QR de pe pozele legitimațiilor deja încărcate și leagă jucătorii de cardul FRB eID. Pozele se
            citesc în acest browser; PDF-urile se sar.
          </p>
          <EidBackfill />
        </Card>
      )}

      <div className="mb-3 inline-flex rounded-xl border border-slate-300 bg-white p-1 text-sm">
        {[
          { key: "", label: "Următoare" },
          { key: "trecute", label: "Trecute" },
          { key: "toate", label: "Toate" },
        ].map((x) => (
          <Link
            key={x.key}
            href={href({ cand: x.key })}
            className={`min-h-9 rounded-lg px-4 py-1.5 font-semibold ${
              f.cand === x.key ? "bg-brand-900 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {x.label}
          </Link>
        ))}
      </div>

      <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map((x) => (
          <Link
            key={x.key}
            href={href({ status: x.key })}
            className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${
              f.status === x.key ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"
            }`}
          >
            {x.label}
            {x.key && counts[x.key] ? ` (${counts[x.key]})` : ""}
          </Link>
        ))}
      </div>

      <AutoFilterForm
        key={query({})}
        className="mb-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3"
        showClear={anyFilter}
      >
        <input type="hidden" name="status" value={f.status} />
        <input type="hidden" name="sort" value={f.sort} />
        <input type="hidden" name="cand" value={f.cand} />
        <input
          type="search"
          name="q"
          defaultValue={f.q}
          placeholder="Caută echipă sau club…"
          aria-label="Echipă sau club"
          className={inputClass}
        />
        <div className="grid grid-cols-2 gap-2">
          <select name="categorie" defaultValue={f.categorie} aria-label="Categoria" className={inputClass}>
            <option value="">Toate categoriile</option>
            {categories.map((c) => (
              <option key={c.id} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
          <select name="regiune" defaultValue={f.regiune} aria-label="Regiunea" className={inputClass}>
            <option value="">Toate regiunile</option>
            <option value="SR5">SR5</option>
            <option value="SR6">SR6</option>
            <option value="mixt">Mixte (SR5 + SR6)</option>
          </select>
        </div>
        <div className={manyTournaments ? "grid grid-cols-2 gap-2" : ""}>
          {manyTournaments && (
            <select name="turneu" defaultValue={f.turneu} aria-label="Turneul" className={inputClass}>
              <option value="">Toate turneele</option>
              {tournaments.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
          <select name="oras" defaultValue={f.oras} aria-label="Orașul sălii" className={inputClass}>
            <option value="">Toate orașele (sala)</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-slate-600">
            Turneu de la
            <input type="date" name="de" defaultValue={f.de} className={`${inputClass} mt-0.5`} />
          </label>
          <label className="text-xs text-slate-600">
            până la
            <input type="date" name="pana" defaultValue={f.pana} className={`${inputClass} mt-0.5`} />
          </label>
        </div>
      </AutoFilterForm>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-sm">
          <span className="text-slate-500">Ordonare:</span>
          {[
            { key: "", label: "Data turneului" },
            { key: "grupa", label: "Categorie / grupă" },
          ].map((o) => (
            <Link
              key={o.key}
              href={href({ sort: o.key })}
              className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs ${
                f.sort === o.key ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 bg-white"
              }`}
            >
              {o.label}
            </Link>
          ))}
        </div>
        <a href={`/admin/pdf?${query({})}`} className={buttonClass("secondary")} download>
          📄 Descarcă PDF
        </a>
      </div>
      <p className="mb-2 text-xs text-slate-500">
        {rows.length === 1 ? "1 grupă afișată" : `${rows.length} grupe afișate`}
      </p>

      {rows.length === 0 && <p className="text-sm text-slate-500">Nicio grupă pentru filtrul ales.</p>}

      {sections.map(({ heading, groups }) => (
        <section key={heading} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{heading}</h2>
          <div className="space-y-2">
            {groups.map((g) => {
              const st = GROUP_STATUS[g.status ?? "no_proposal"];
              const host = g.host;
              return (
                <Link key={g.group_id} href={`/grupa/${g.group_id}`} className="block">
                  <Card className="active:bg-slate-50">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">
                        {byDate && (
                          <span className="text-slate-500">
                            {g.category_code}
                            {manyTournaments && ` · ${g.tournament_name}`} ·{" "}
                          </span>
                        )}
                        {g.group_name}
                      </span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                    {host ? (
                      <div className="mt-1 text-sm text-slate-600">
                        {formatDateRange(host.start_date, host.end_date)} · {host.gym?.name}, {host.gym?.city}
                        <span className="block text-xs text-slate-500">Organizator: {host.team?.name}</span>
                      </div>
                    ) : (
                      (g.pending_count ?? 0) > 0 && (
                        <div className="mt-1 text-xs text-slate-500">
                          {g.pending_count} {g.pending_count === 1 ? "propunere" : "propuneri"} în așteptare
                        </div>
                      )
                    )}
                    {(g.games_count ?? 0) > 0 && (
                      <div className="mt-1 text-xs text-slate-500">
                        Meciuri: {g.games_done}/{g.games_count} cu rezultat
                      </div>
                    )}
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

/** Master admin: which regions nominate officials in the app. */
async function RegionNominationsCard() {
  const settings = await getRegionSettings();
  const regions = ["SR5", "SR6"] as const;
  return (
    <Card className="mb-4">
      <div className="mb-2 text-sm font-semibold">Nominalizări de oficiali în aplicație</div>
      <ul className="space-y-2">
        {regions.map((r) => {
          const on = settings.get(r) ?? true;
          return (
            <li key={r} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {r}: {on ? <Badge tone="green">da</Badge> : <Badge tone="amber">nu</Badge>}
              </span>
              <ActionForm
                action={setRegionNominations}
                confirm={
                  on
                    ? `Opriți nominalizările în ${r}? Toți arbitrii și oficialii de masă din ${r} vor putea ține foaia la orice meci din regiune, iar numele se trec pe foaie. Decontul nu va fi afișat în ${r}.`
                    : `Porniți nominalizările în ${r}?`
                }
              >
                <input type="hidden" name="region" value={r} />
                <input type="hidden" name="nominations" value={on ? "0" : "1"} />
                <SubmitButton variant="secondary">{on ? "Oprește" : "Pornește"}</SubmitButton>
              </ActionForm>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-slate-500">
        Fără nominalizări: orice arbitru sau oficial de masă din regiune ține foaia de joc la meciurile regiunii și
        trece numele oficialilor pe foaie; meniurile de nominalizări, indisponibilități și decont sunt ascunse.
      </p>
    </Card>
  );
}
