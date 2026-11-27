/** Rules for forming the groups of Turneul 2 from Turneul 1 (pure: no database). */
import { compareAcrossGroups, type GroupRanking, type Placing } from "@/lib/ranking";

export type Region = "SR5" | "SR6";

/**
 * Who goes into a new group: the teams on `place` in the source groups (`from` = group names,
 * default all groups of the unit), ordered best first (win rate, difference / game, scored / game).
 * `best: n` = only the best n not placed yet; `rest` = those on that place not placed by another slot.
 */
type Slot = { place: number; from?: string[]; best?: number; rest?: boolean };

type NewGroup = {
  name: string;
  region: Region | null;
  slots: Slot[];
  /** the teams collected are dealt into these groups (snake, best first) instead of one group */
  splitInto?: { name: string; region: Region | null }[];
};

export type Unit = {
  key: string;
  label: string;
  /** source groups: region of the Turneul 1 groups ("any" = all groups of the category) */
  sources: Region | "any";
  /** the region whose admins may create the groups (null = master admin only for mixed groups) */
  region: Region | null;
  groups: NewGroup[];
};

export type Rule = { kind: "regroup"; units: Unit[]; note: string } | { kind: "same"; note: string };

const regionalValue = (r: Region): NewGroup[] => [
  { name: `Grupa A (${r})`, region: r, slots: [{ place: 1 }] },
  { name: `Grupa B (${r})`, region: r, slots: [{ place: 2 }, { place: 3, best: 1 }] },
  { name: `Grupa C (${r})`, region: r, slots: [{ place: 3, rest: true }, { place: 4 }] },
];

const byLevelAll: NewGroup[] = [
  { name: "Grupa 1", region: null, slots: [{ place: 1 }] },
  { name: "Grupa 2", region: null, slots: [{ place: 2 }] },
  { name: "Grupa 3", region: null, slots: [{ place: 3 }, { place: 4 }] },
];

/** Turneul 1 -> Turneul 2, by category code (regional categories). */
export const RULES_T2: Record<string, Rule> = {
  U10M: {
    kind: "regroup",
    note: "Regional: SR5 în grupe valorice A/B/C, SR6 în turnee de calificare GVA / GVB.",
    units: [
      { key: "SR5", label: "SR5", sources: "SR5", region: "SR5", groups: regionalValue("SR5") },
      {
        key: "SR6",
        label: "SR6",
        sources: "SR6",
        region: "SR6",
        groups: [
          { name: "Calificare GVA (SR6)", region: "SR6", slots: [{ place: 1 }, { place: 2, best: 1 }] },
          { name: "Calificare GVB (SR6)", region: "SR6", slots: [{ place: 2, rest: true }, { place: 3 }, { place: 4 }] },
        ],
      },
    ],
  },
  U12M: {
    kind: "regroup",
    note: "Regional: SR5 în grupe valorice A/B/C, SR6 în turnee de calificare GVA / GVB (GVB în 3 grupe de 3).",
    units: [
      { key: "SR5", label: "SR5", sources: "SR5", region: "SR5", groups: regionalValue("SR5") },
      {
        key: "SR6",
        label: "SR6",
        sources: "SR6",
        region: "SR6",
        groups: [
          { name: "Calificare GVA (SR6)", region: "SR6", slots: [{ place: 1 }, { place: 2, best: 1 }] },
          {
            name: "Calificare GVB (SR6)",
            region: "SR6",
            slots: [{ place: 2, rest: true }, { place: 3 }, { place: 4 }],
            splitInto: [
              { name: "Calificare GVB 1 (SR6)", region: "SR6" },
              { name: "Calificare GVB 2 (SR6)", region: "SR6" },
              { name: "Calificare GVB 3 (SR6)", region: "SR6" },
            ],
          },
        ],
      },
    ],
  },
  U10F: {
    kind: "regroup",
    note: "Promovare / retrogradare: locul 3 din Grupa 1 coboară, locul 1 din Grupa 2 urcă.",
    units: [
      {
        key: "all",
        label: "SR6",
        sources: "any",
        region: "SR6",
        groups: [
          {
            name: "Grupa 1",
            region: "SR6",
            slots: [
              { place: 1, from: ["Grupa 1"] },
              { place: 2, from: ["Grupa 1"] },
              { place: 1, from: ["Grupa 2"] },
            ],
          },
          {
            name: "Grupa 2",
            region: "SR6",
            slots: [
              { place: 3, from: ["Grupa 1"] },
              { place: 2, from: ["Grupa 2"] },
              { place: 3, from: ["Grupa 2"] },
            ],
          },
        ],
      },
    ],
  },
  U12F: {
    kind: "regroup",
    note: "Zonal (SR5 + SR6), grupe valorice 4 + 3 + 3.",
    units: [
      {
        key: "all",
        label: "SR5 + SR6",
        sources: "any",
        region: null,
        groups: [
          {
            name: "Grupa 1",
            region: null,
            slots: [
              { place: 1, from: ["Grupa A"] },
              { place: 2, from: ["Grupa A"] },
              { place: 1, from: ["Grupa B", "Grupa C"] },
            ],
          },
          {
            name: "Grupa 2",
            region: null,
            slots: [
              { place: 3, from: ["Grupa A"] },
              { place: 2, from: ["Grupa B", "Grupa C"] },
            ],
          },
          {
            name: "Grupa 3",
            region: null,
            slots: [
              { place: 4, from: ["Grupa A"] },
              { place: 3, from: ["Grupa B", "Grupa C"] },
            ],
          },
        ],
      },
    ],
  },
  U13M: {
    kind: "regroup",
    note: "Zonal (SR5 + SR6): Grupa 1 = locurile 1, Grupa 2 = locurile 2, Grupa 3 = locurile 3 și 4.",
    units: [{ key: "all", label: "SR5 + SR6", sources: "any", region: null, groups: byLevelAll }],
  },
  U14M: {
    kind: "regroup",
    note: "Zonal (SR5 + SR6): Grupa 1 = locurile 1, Grupa 2 = locurile 2, Grupa 3 = locurile 3 și 4.",
    units: [{ key: "all", label: "SR5 + SR6", sources: "any", region: null, groups: byLevelAll }],
  },
  U14F: { kind: "same", note: "Grupă unică: aceleași echipe, clasament cumulat." },
  U15M: { kind: "same", note: "Grupă unică: aceleași echipe, clasament cumulat." },
  U16M: { kind: "same", note: "Grupă unică: aceleași echipe, clasament cumulat." },
  U18M: { kind: "same", note: "Grupele A și B continuă cu aceleași echipe." },
};

export type SourceGroup = {
  id: string;
  name: string;
  region: Region | null;
  ranking: GroupRanking;
  teamName: (id: string) => string;
};

export type ProposedTeam = { id: string; name: string; reason: string; seed: number };
export type ProposedGroup = { name: string; region: Region | null; level: number; teams: ProposedTeam[] };

export type UnitPlan = {
  key: string;
  label: string;
  region: Region | null;
  sources: SourceGroup[];
  proposal: ProposedGroup[];
  /** teams of the source groups that no rule placed */
  unplaced: { id: string; name: string; reason: string }[];
  /** all source groups have every result */
  ready: boolean;
  /** groups of this unit already created in the next tournament */
  created: { id: string; name: string }[];
};

const placeWord = (p: number) => `Locul ${p}`;

function snake<T>(items: T[], n: number): T[][] {
  const out: T[][] = Array.from({ length: n }, () => []);
  items.forEach((it, i) => {
    const row = Math.floor(i / n);
    const col = i % n;
    out[row % 2 === 0 ? col : n - 1 - col].push(it);
  });
  return out;
}

export function planUnit(unit: Unit, sources: SourceGroup[]): Omit<UnitPlan, "created"> {
  const taken = new Set<string>();
  const collected = new Map<NewGroup, (ProposedTeam & { slot: number })[]>(unit.groups.map((g) => [g, []]));

  const candidates = (slot: Slot) => {
    const groups = slot.from ? sources.filter((s) => slot.from!.includes(s.name)) : sources;
    const list: { p: Placing; g: SourceGroup }[] = [];
    for (const g of groups) {
      const p = g.ranking.placings.find((x) => x.place === slot.place);
      if (p) list.push({ p, g });
    }
    return list.sort((a, b) => compareAcrossGroups(a.p, b.p) || a.g.name.localeCompare(b.g.name, "ro"));
  };

  const run = (restPass: boolean) => {
    for (const g of unit.groups) {
      for (const [slotIndex, slot] of g.slots.entries()) {
        if (!!slot.rest !== restPass) continue;
        let list = candidates(slot).filter((c) => !taken.has(c.p.teamId));
        if (slot.best) list = list.slice(0, slot.best);
        for (const c of list) {
          taken.add(c.p.teamId);
          const reason =
            `${placeWord(slot.place)} · ${c.g.name}` +
            (slot.best ? ` (cel mai bun loc ${slot.place})` : "") +
            (c.p.tiedByLots ? " · egalitate perfectă, verificați" : "");
          collected.get(g)!.push({ id: c.p.teamId, name: c.g.teamName(c.p.teamId), reason, seed: 0, slot: slotIndex });
        }
      }
    }
  };
  run(false);
  run(true);

  // number the seeds (the best first)
  const proposal: ProposedGroup[] = [];
  for (const g of unit.groups) {
    // in the order of the rule's slots (a "rest" slot is filled last but keeps its position)
    const teams = collected
      .get(g)!
      .map((t, i) => ({ t, i }))
      .sort((a, b) => a.t.slot - b.t.slot || a.i - b.i)
      .map(({ t }) => ({ id: t.id, name: t.name, reason: t.reason, seed: t.seed }));
    if (g.splitInto) {
      snake(teams, g.splitInto.length).forEach((part, i) =>
        proposal.push({
          name: g.splitInto![i].name,
          region: g.splitInto![i].region,
          level: proposal.length + 1,
          teams: part.map((t, j) => ({ ...t, seed: j + 1 })),
        }),
      );
    } else {
      proposal.push({
        name: g.name,
        region: g.region,
        level: proposal.length + 1,
        teams: teams.map((t, j) => ({ ...t, seed: j + 1 })),
      });
    }
  }

  const unplaced = sources.flatMap((s) =>
    s.ranking.placings
      .filter((p) => !taken.has(p.teamId))
      .map((p) => ({ id: p.teamId, name: s.teamName(p.teamId), reason: `${placeWord(p.place)} · ${s.name}` })),
  );

  return {
    key: unit.key,
    label: unit.label,
    region: unit.region,
    sources,
    proposal,
    unplaced,
    ready: sources.length > 0 && sources.every((s) => s.ranking.complete),
  };
}

