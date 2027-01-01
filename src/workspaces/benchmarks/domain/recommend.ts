import { benchmark } from "../config/benchmarks";
import { COSTED, type Scenario } from "../config/scenarios";
import { combine, group, share, standings, taskCost, thrifty, type Score, type Standing } from "./rank";
import type { Board, Effort, Model } from "./types";

export interface Evidence {
  benchmark: string;
  value: number;
  /** Place among the current models and how many there were. */
  place: number;
  of: number;
  /** Share of the best result, 0 to 100. */
  share: number | null;
  tied?: boolean;
}

interface Proof {
  /** Tests of the scenario it has taken, the strongest place first. */
  evidence: Evidence[];
  /** Tests of the scenario with fresh results that it has not taken. */
  missing: string[];
}

export interface Choice extends Proof {
  model: Model;
  score: number;
  /** Real price of a task against the cheapest model. */
  cost: number | null;
  /** Lower effort with nearly the same result. */
  tip: Tip | null;
}

export interface Tip {
  benchmark: string;
  effort: Effort;
  value: number;
  best: number;
  /** How many times cheaper it is than the best setting. */
  saving: number;
}

export interface Advice {
  scenario: Scenario;
  best: Choice;
  /** Cheapest model close to the best. Null when the best one is that already. */
  value: Choice | null;
  /** Strongest model of another company. */
  other: Choice | null;
  /** Models as good as the best one for all that the tests can tell. */
  equals: Model[];
  /** Looks stronger, but has taken too few of the tests to be recommended. */
  unproven: { model: Model; tests: number } | null;
  /** How far the second is behind. */
  lead: number;
  confidence: "high" | "medium" | "low";
}

/** Distance to the best that still counts as nearly the same result. */
export const NEAR = 10;
/** A smaller lead than this says nothing. */
export const EQUAL = 2;
/** Without half of the evidence a model is not recommended. */
const ENOUGH = 0.5;

/** Only what anybody can use today is recommended. */
export const available = (m: Model) => m.current && m.access === "open";

export function advise(board: Pick<Board, "models" | "results">, scenario: Scenario): Advice | null {
  const tests = Object.entries(scenario.tests).flatMap(([id, weight]) => {
    const found = benchmark(id);
    return found ? [{ benchmark: found, weight }] : [];
  });
  const scores = combine(board, tests, available);
  const proven = scores.filter((s) => s.coverage >= ENOUGH);
  if (!proven.length) return null;
  const sure = proven.map((s) => ({ ...s, value: s.value + 100 - proven[0].value }));

  const costs = taskCost(board, COSTED, available);
  const lists = new Map(tests.map(({ benchmark: b }) => [b.id, standings(board, b.id, available)]));
  const pick = (s: Score): Choice => ({ model: s.model, score: s.value, cost: costs.get(s.model.id) ?? null, tip: tipFor(board, s.model.id, Object.keys(scenario.tests)), ...proof(s.model, lists) });

  const strongest = sure[0];
  const near = sure.filter((s) => strongest.value - s.value <= NEAR && costs.has(s.model.id));
  const cheapest = near.sort((a, b) => costs.get(a.model.id)! - costs.get(b.model.id)! || b.value - a.value)[0];
  const best = scenario.goal === "value" && cheapest ? cheapest : strongest;
  const second = sure.find((s) => s !== strongest);
  const lead = second ? strongest.value - second.value : 0;
  const value = scenario.goal === "value" ? strongest : cheapest;
  const other = sure.find((s) => s.model.company !== best.model.company);
  return {
    scenario,
    best: pick(best),
    value: value && value !== best ? pick(value) : null,
    other: other && other !== value ? pick(other) : null,
    equals: sure.filter((s) => s !== strongest && s.model !== best.model && strongest.value - s.value <= EQUAL).map((s) => s.model),
    unproven: scores[0] === proven[0] ? null : { model: scores[0].model, tests: scores[0].tests.length },
    lead,
    confidence: best.tests.length < 2 || best.coverage < 0.6 ? "low" : best.coverage >= 0.75 && best.tests.length >= 3 ? "high" : "medium",
  };
}

/** Looks for a test of the scenario where a lower effort level gave nearly as much for far less. */
function tipFor(board: Pick<Board, "results">, model: string, tests: string[]): Tip | null {
  const tips = tests.flatMap((id): Tip[] => {
    const runs = group(board.results[id] ?? [], (r) => r.model).get(model)?.filter((r) => r.effort && r.cost) ?? [];
    if (runs.length < 3) return [];
    const best = runs.reduce((a, b) => (b.value > a.value ? b : a));
    const run = thrifty(runs);
    return run && run.effort !== best.effort && best.cost! / run.cost! >= 1.5 ? [{ benchmark: id, effort: run.effort!, value: run.value, best: best.value, saving: best.cost! / run.cost! }] : [];
  });
  return tips.sort((a, b) => b.saving - a.saving)[0] ?? null;
}

function proof(model: Model, lists: Map<string, Standing[]>): Proof {
  const evidence: Evidence[] = [];
  const missing: string[] = [];
  for (const [id, list] of lists) {
    if (list.length < 2) continue;
    const at = list.findIndex((r) => r.model === model.id);
    if (at < 0) missing.push(id);
    else evidence.push({ benchmark: id, value: list[at].value, place: at + 1, of: list.length, share: share(benchmark(id)!, list[at].value, list[0].value), tied: list[at].tied });
  }
  return { evidence: evidence.sort((a, b) => a.place - b.place || (b.share ?? 0) - (a.share ?? 0)), missing };
}
