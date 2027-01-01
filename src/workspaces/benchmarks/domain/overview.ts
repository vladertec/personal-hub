import { AREAS, type AreaId } from "../config/areas";
import { inArea } from "../config/benchmarks";
import { COMPANY_IDS, type CompanyId } from "../config/companies";
import { COSTED } from "../config/scenarios";
import { blended } from "./catalog";
import { combine, taskCost, type Score } from "./rank";
import { available, EQUAL } from "./recommend";
import type { Board, Model } from "./types";

type Data = Pick<Board, "models" | "results">;

/** Areas that end in one score. Cost has its own units, and the harness is judged apart from the model. */
export const SCORED = AREAS.map((a) => a.id).filter((id): id is Exclude<AreaId, "harness" | "efficiency"> => id !== "harness" && id !== "efficiency");
export type ScoredArea = (typeof SCORED)[number];

/** With fewer of the tests than this a score is shown as uncertain and never called a lead. */
export const SOLID = 0.5;

export const areaScore = (board: Data, area: AreaId, keep: (m: Model) => boolean): Score[] => combine(board, inArea(area).map((benchmark) => ({ benchmark, weight: 1 })), keep);

export type AreaScores = Record<ScoredArea, Score[]>;
export const areaScores = (board: Data, keep = available): AreaScores => Object.fromEntries(SCORED.map((id) => [id, areaScore(board, id, keep)])) as AreaScores;

export interface AreaLead {
  area: ScoredArea;
  best: Score;
  /** Points to the best model of another company. */
  lead: number;
  /** So small a lead says nothing. */
  even: boolean;
}

/** Who is ahead in every area, among the models that took at least half of its tests. */
export function areaLeads(scores: AreaScores): AreaLead[] {
  return SCORED.flatMap((area) => {
    const solid = scores[area].filter((s) => s.coverage >= SOLID);
    if (!solid.length) return [];
    const rival = solid.find((s) => s.model.company !== solid[0].model.company);
    const lead = rival ? solid[0].value - rival.value : Infinity;
    return [{ area, best: solid[0], lead, even: lead <= EQUAL }];
  });
}

export interface Verdict {
  best: Model;
  /** Strongest model of another company. */
  rival: Model | null;
  gap: number;
  /** The gap is within the error of the measurement. */
  tied: boolean;
  /** Stronger models that only chosen customers can use. */
  closed: Model[];
}

const byIndex = (list: Model[]) => list.filter((m) => m.index).sort((a, b) => b.index!.value - a.index!.value);
const half = (m: Model) => (m.index!.high - m.index!.low) / 2;

export function verdict(models: Model[]): Verdict | null {
  const open = byIndex(models.filter((m) => m.access === "open"));
  const best = open[0];
  if (!best) return null;
  const rival = open.find((m) => m.company !== best.company) ?? null;
  const gap = rival ? best.index!.value - rival.index!.value : 0;
  return { best, rival, gap, tied: !!rival && gap <= Math.hypot(half(best), half(rival)), closed: byIndex(models.filter((m) => m.access === "limited" && m.index && m.index.value > best.index!.value)) };
}

/** The strongest current model anybody can use, per company. */
export function flagships(models: Model[]): Model[] {
  return COMPANY_IDS.flatMap((id) => byIndex(models.filter((m) => m.company === id && available(m)))[0] ?? []);
}

export interface Reading {
  value: number;
  /** Rests on few tests. */
  thin?: boolean;
}

export interface Indicator {
  id: "intelligence" | ScoredArea | "context" | "speed" | "latency" | "price" | "task" | "worth";
  /** Less is better. */
  lower: boolean;
  of: (m: Model) => Reading | null;
}

/** What the overview compares, one row each. Everything is measured, nothing is an opinion. */
export function indicators(board: Data, scores: AreaScores): Indicator[] {
  const costs = taskCost(board, COSTED, available);
  const work = combine(board, COSTED.flatMap((id) => inArea("software").concat(inArea("agents"), inArea("efficiency")).filter((b) => b.id === id).slice(0, 1)).map((benchmark) => ({ benchmark, weight: 1 })), available);
  const plain = (of: (m: Model) => number | null | undefined) => (m: Model) => {
    const value = of(m);
    return value == null ? null : { value };
  };
  const worth = new Map(work.flatMap((s) => (costs.has(s.model.id) ? [[s.model.id, s.value / costs.get(s.model.id)!]] : [])));
  const top = Math.max(...worth.values());
  return [
    { id: "intelligence", lower: false, of: plain((m) => m.index?.value) },
    ...SCORED.map((area): Indicator => ({
      id: area,
      lower: false,
      of: (m) => {
        const s = scores[area].find((x) => x.model.id === m.id);
        return s ? { value: s.value, thin: s.coverage < SOLID } : null;
      },
    })),
    { id: "context", lower: false, of: plain((m) => m.context) },
    { id: "speed", lower: false, of: plain((m) => m.speed?.tokens) },
    { id: "latency", lower: true, of: plain((m) => m.speed?.first) },
    { id: "price", lower: true, of: plain((m) => m.price && blended(m.price)) },
    { id: "task", lower: true, of: plain((m) => costs.get(m.id)) },
    { id: "worth", lower: false, of: plain((m) => (worth.has(m.id) ? (100 * worth.get(m.id)!) / top : null)) },
  ];
}

export interface Entry extends Reading {
  model: Model;
}

/** One reading per company: of the given models, or of the best model of each company in this row. */
export function entries(indicator: Indicator, models: Model[]): Map<CompanyId, Entry> {
  const best = new Map<CompanyId, Entry>();
  for (const model of models) {
    const reading = indicator.of(model);
    if (!reading) continue;
    const known = best.get(model.company);
    const better = !known || (known.thin && !reading.thin) || (!!known.thin === !!reading.thin && (indicator.lower ? reading.value < known.value : reading.value > known.value));
    if (better) best.set(model.company, { ...reading, model });
  }
  return best;
}

/** The best entry, if it rests on enough tests, and whether it is ahead by more than chance. */
export function leader(indicator: Indicator, row: Map<CompanyId, Entry>): { company: CompanyId; even: CompanyId[] } | null {
  const sorted = [...row].sort(([, a], [, b]) => (indicator.lower ? a.value - b.value : b.value - a.value));
  // A first place that rests on few tests is a guess, and nobody else is first either.
  if (sorted.length < 2 || sorted[0][1].thin) return null;
  const [[company, best]] = sorted;
  const error = (m: Model) => (m.index ? half(m) : 0);
  const near = (e: Entry) => {
    if (indicator.id === "intelligence") return best.value - e.value <= Math.hypot(error(best.model), error(e.model));
    if (SCORED.some((id) => id === indicator.id)) return best.value - e.value <= EQUAL;
    // Prices, speeds and sizes are exact, but nobody feels a difference of five percent.
    return Math.abs(e.value - best.value) <= 0.05 * Math.max(best.value, e.value);
  };
  return { company, even: sorted.slice(1).filter(([, e]) => near(e)).map(([id]) => id) };
}
