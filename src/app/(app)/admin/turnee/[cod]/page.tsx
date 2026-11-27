import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { canAdminRegion, requireAdmin } from "@/lib/auth";
import { regionLabel } from "@/lib/groups-listing";
import { getNextRound, type SourceGroup, type UnitPlan } from "@/lib/next-round";
import { createNextRound, deleteNextRound } from "../actions";

/** Admin: Turneul 1 placings of a category and the proposed groups of Turneul 2. */
export default async function NextTournamentCategoryPage({ params }: PageProps<"/admin/turnee/[cod]">) {
  const { cod } = await params;
  const user = await requireAdmin();
  const plan = await getNextRound(cod.toUpperCase());
  if (!plan) notFound();

  return (
    <>
      <PageTitle back="/admin/turnee" sub={plan.rule?.note ?? "Nu există reguli pentru această categorie."}>
        {plan.category.name} · Turneul 2
      </PageTitle>
      {plan.units.length === 0 && (
        <Card>
          <p className="text-sm text-slate-600">Categoria nu are grupe în Turneul 1 sau reguli pentru Turneul 2.</p>
        </Card>
      )}
      <div className="space-y-8">
        {plan.units.map((u) => (
          <Unit key={u.key} code={plan.category.code} unit={u} canEdit={canAdminRegion(user, u.region)} />
        ))}
      </div>
    </>
  );
}

function Unit({ code, unit, canEdit }: { code: string; unit: UnitPlan; canEdit: boolean }) {
  const waiting = unit.sources.filter((s) => !s.ranking.complete);
  return (
    <section>
      <SectionTitle>{unit.label}</SectionTitle>

      <h3 className="mb-2 text-sm font-semibold text-slate-700">Clasamente Turneul 1</h3>
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {unit.sources.map((s) => (
          <SourceCard key={s.id} s={s} />
        ))}
      </div>

      {unit.created.length > 0 ? (
        <Card className="border-emerald-200">
          <h3 className="font-semibold">Grupele Turneului 2 sunt create</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {unit.created.map((g) => (
              <li key={g.id}>
                <Link href={`/grupa/${g.id}`} className="text-orange-700 underline">
                  {g.name}
                </Link>
              </li>
            ))}
          </ul>
          {canEdit && (
            <ActionForm
              action={deleteNextRound}
              className="mt-3"
              confirm="Ștergeți grupele Turneului 2 create pentru această regiune? Se pot crea din nou."
            >
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="unit" value={unit.key} />
              <button className="py-1 text-sm text-red-700 underline">Șterge grupele (doar fără propuneri / meciuri)</button>
            </ActionForm>
          )}
        </Card>
      ) : (
        <Card>
          <h3 className="font-semibold">Grupele propuse pentru Turneul 2</h3>
          <p className="mb-3 text-xs text-slate-500">
            Ordinea din fiecare grupă este cea de cap de serie (la grupele de 4: SF1 = 1 cu 4, SF2 = 2 cu 3). Puteți muta o
            echipă în altă grupă sau o puteți scoate („Nu participă”).
          </p>
          {waiting.length > 0 && (
            <p className="mb-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">
              Propunere provizorie: se așteaptă rezultatele din {waiting.map((s) => s.name).join(", ")}.
            </p>
          )}
          <ActionForm action={createNextRound} confirm="Creați grupele Turneului 2? Echipele vor fi anunțate.">
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="unit" value={unit.key} />
            <div className="space-y-4">
              {unit.proposal.map((g) => (
                <div key={g.name}>
                  <div className="mb-1 flex items-center gap-2">
                    <span className="font-medium">{g.name}</span>
                    <Badge>{regionLabel(g.region)}</Badge>
                    <span className="text-xs text-slate-500">{g.teams.length} echipe</span>
                  </div>
                  <ul className="space-y-1">
                    {g.teams.map((t) => (
                      <TeamRow key={t.id} team={t} seed={t.seed} current={g.name} groups={unit.proposal.map((p) => p.name)} disabled={!canEdit} />
                    ))}
                  </ul>
                </div>
              ))}
              {unit.unplaced.length > 0 && (
                <div>
                  <div className="mb-1 font-medium text-amber-800">Echipe neplasate de reguli</div>
                  <ul className="space-y-1">
                    {unit.unplaced.map((t) => (
                      <TeamRow key={t.id} team={t} current="" groups={unit.proposal.map((p) => p.name)} disabled={!canEdit} />
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {canEdit ? (
              unit.ready ? (
                <SubmitButton>Creează grupele Turneului 2</SubmitButton>
              ) : (
                <p className="text-sm text-slate-500">Grupele se pot crea după ultimul rezultat din Turneul 1.</p>
              )
            ) : (
              <p className="text-sm text-slate-500">Doar administratorii regiunii pot crea aceste grupe.</p>
            )}
          </ActionForm>
        </Card>
      )}
    </section>
  );
}

function TeamRow({
  team,
  seed,
  current,
  groups,
  disabled,
}: {
  team: { id: string; name: string; reason: string };
  seed?: number;
  current: string;
  groups: string[];
  disabled: boolean;
}) {
  return (
    <li className="flex flex-col gap-1 rounded-lg bg-slate-50 p-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="text-sm">
          {seed && <span className="mr-1 text-slate-400">{seed}.</span>}
          {team.name}
        </div>
        <div className="text-xs text-slate-500">{team.reason}</div>
      </div>
      <select
        name={`team__${team.id}`}
        defaultValue={current}
        disabled={disabled}
        aria-label={`Grupa pentru ${team.name}`}
        className={`${inputClass} sm:w-56`}
      >
        {groups.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
        <option value="">Nu participă</option>
      </select>
    </li>
  );
}

function SourceCard({ s }: { s: SourceGroup }) {
  return (
    <Card>
      <div className="mb-1 flex items-center justify-between gap-2">
        <Link href={`/grupa/${s.id}`} className="font-medium text-orange-700 underline">
          {s.name}
        </Link>
        {s.ranking.complete ? <Badge tone="green">încheiată</Badge> : <Badge tone="amber">în desfășurare</Badge>}
      </div>
      <ol className="space-y-0.5 text-sm">
        {s.ranking.placings.map((p) => (
          <li key={p.teamId} className="flex justify-between gap-2">
            <span>
              {p.place}. {s.teamName(p.teamId)}
              {p.tiedByLots && <span className="text-amber-700"> · egalitate perfectă</span>}
            </span>
            <span className="shrink-0 tabular-nums text-slate-500">
              {p.played > 0 ? `${p.won}V ${p.lost}Î ${p.pointsFor - p.pointsAgainst > 0 ? "+" : ""}${p.pointsFor - p.pointsAgainst}` : "–"}
            </span>
          </li>
        ))}
      </ol>
      {s.ranking.byFinals && <p className="mt-1 text-xs text-slate-400">Locurile din finale</p>}
    </Card>
  );
}
