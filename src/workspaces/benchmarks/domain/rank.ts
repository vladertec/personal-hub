import type { Benchmark } from "../config/benchmarks";
import type { Board, Model, Result } from "./types";

export interface Standing extends Result {
  who: Model;
  /** Distance to the best result in the units of the test. */
  gap: number;
  /** The distance is within the error of both results. Undefined when the source gives no error. */
  tied?: boolean;
}

export const modelMap = (models: Model[]) => new Map(models.map((m) => [m.id, m]));

const half = (r: Result) => (r.low != null && r.high != null ? (r.high - r.low) / 2 : null);

/** Best result of every model, at whichever setting it was reached. */
export function bestOf(results: Result[]): Map<string, Result> {
  const best = new Map<string, Result>();
  for (const r of results) {
    const known = best.get(r.model);
    // At the same score the cheaper run stands for the model.
    if (!known || r.value > known.value || (r.value === known.value && (r.cost ?? Infinity) < (known.cost ?? Infinity))) best.set(r.model, r);
  }
  return best;
}

/** The cheapest run that keeps at least 97% of the model's best result. The highest effort rarely pays for itself. */
export function thrifty(runs: Result[]): Result | null {
  const best = Math.max(...runs.map((r) => r.value));
  return runs.filter((r) => r.cost && r.value >= 0.97 * best).sort((a, b) => a.cost! - b.cost!)[0] ?? null;
}

export function standings(board: Pick<Board, "models" | "results">, id: string, keep: (m: Model) => boolean = () => true): Standing[] {
  const models = modelMap(board.models);
  const list = [...bestOf(board.results[id] ?? []).values()]
    .flatMap((r) => {
      const who = models.get(r.model);
      return who && keep(who) ? [{ ...r, who, gap: 0 } as Standing] : [];
    })
    .sort((a, b) => b.value - a.value);
  const top = list[0];
  for (const r of list) {
    r.gap = top.value - r.value;
    const [a, b] = [half(top), half(r)];
    if (r !== top && a != null && b != null) r.tied = r.gap <= Math.hypot(a, b);
  }
  return list;
}

/** Without a published error a difference of two hundredths of the best result says as little. */
export const level = (first: Standing, r: Standing): boolean => r.tied ?? r.gap <= 0.02 * Math.abs(first.value);

/** Three different models at 95% and more: the test no longer tells the best ones apart. */
export function atCeiling(benchmark: Pick<Benchmark, "unit">, list: Pick<Result, "value">[]): boolean {
  return benchmark.unit === "pct" && list.length > 2 && list[2].value >= 95;
}

/**
 * Result as a share of the best one, 0 to 100, so tests of different scales can stand side by side.
 * Votes become the chance to be preferred over the leader, doubled: an equal rival gets 100.
 * Money and hours have no top and never enter an average.
 */
export function share(benchmark: Pick<Benchmark, "unit">, value: number, best: number): number | null {
  switch (benchmark.unit) {
    case "elo":
      return 200 / (1 + 10 ** ((best - value) / 400));
    case "pct":
    case "points":
      return best > 0 ? (100 * Math.max(0, value)) / best : null;
    default:
      return null;
  }
}

export interface Test {
  benchmark: Benchmark;
  weight: number;
}

export interface Score {
  model: Model;
  /** 100 is the strongest model of the group. */
  value: number;
  /** Tests it has taken, out of those that count. */
  tests: string[];
  /** Share of the total weight that these tests carry. */
  coverage: number;
}

/**
 * Joins several tests into one score.
 *
 * Models rarely take the same tests, so a plain average would reward whoever skipped the hard ones.
 * Instead every result is split into the strength of the model and the difficulty of the test,
 * and both are fitted together. A missing test then neither helps nor harms.
 * Models with few tests are pulled a little towards the middle.
 */
export function combine(board: Pick<Board, "models" | "results">, tests: Test[], keep: (m: Model) => boolean): Score[] {
  const cells: { model: Model; test: string; share: number; weight: number }[] = [];
  let total = 0;
  for (const { benchmark, weight } of tests) {
    const list = standings(board, benchmark.id, keep);
    if (list.length < 2 || atCeiling(benchmark, list)) continue;
    const mine = list.flatMap((r) => {
      const value = share(benchmark, r.value, list[0].value);
      return value == null ? [] : [{ model: r.who, test: benchmark.id, share: value, weight }];
    });
    if (!mine.length) continue;
    total += weight;
    cells.push(...mine);
  }
  if (!cells.length) return [];

  const strength = new Map<string, number>();
  const level = new Map<string, number>();
  const mean = (list: typeof cells, of: (c: (typeof cells)[number]) => number, pull: number) => list.reduce((s, c) => s + c.weight * of(c), 0) / (list.reduce((s, c) => s + c.weight, 0) + pull);
  const byModel = group(cells, (c) => c.model.id);
  const byTest = group(cells, (c) => c.test);
  const pull = 0.25 * (total / byTest.size);
  for (let round = 0; round < 200; round++) {
    let moved = 0;
    for (const [test, list] of byTest) level.set(test, mean(list, (c) => c.share - (strength.get(c.model.id) ?? 0), 0));
    for (const [id, list] of byModel) {
      const next = mean(list, (c) => c.share - level.get(c.test)!, pull);
      moved = Math.max(moved, Math.abs(next - (strength.get(id) ?? 0)));
      strength.set(id, next);
    }
    if (moved < 1e-6) break;
  }
  const top = Math.max(...strength.values());
  return [...byModel.values()]
    .map((list) => ({ model: list[0].model, value: Math.max(0, 100 + strength.get(list[0].model.id)! - top), tests: list.map((c) => c.test), coverage: list.reduce((s, c) => s + c.weight, 0) / total }))
    .sort((a, b) => b.value - a.value);
}

export function group<T>(list: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of list) {
    const k = key(item);
    const at = map.get(k);
    if (at) at.push(item);
    else map.set(k, [item]);
  }
  return map;
}

/**
 * What a finished task really costs, compared with the cheapest model.
 * A cheap token helps little if a model needs many of them, so the measured price of tasks decides,
 * at the most economical setting that still gives nearly the best result.
 * The same split as above, on the logarithm of the cost.
 */
export function taskCost(board: Pick<Board, "models" | "results">, ids: string[], keep: (m: Model) => boolean): Map<string, number> {
  const models = modelMap(board.models);
  const cells = ids.flatMap((test) =>
    [...group(board.results[test] ?? [], (r) => r.model)].flatMap(([id, runs]) => {
      const who = models.get(id);
      const run = who && keep(who) ? thrifty(runs) : null;
      return run ? [{ id, test, log: Math.log(run.cost!) }] : [];
    }),
  );
  const cost = new Map<string, number>();
  const level = new Map<string, number>();
  const byModel = group(cells, (c) => c.id);
  const byTest = group(cells, (c) => c.test);
  const mean = (list: typeof cells, of: (c: (typeof cells)[number]) => number) => list.reduce((s, c) => s + of(c), 0) / list.length;
  for (let round = 0; round < 200; round++) {
    for (const [test, list] of byTest) level.set(test, mean(list, (c) => c.log - (cost.get(c.id) ?? 0)));
    for (const [id, list] of byModel) cost.set(id, mean(list, (c) => c.log - level.get(c.test)!));
  }
  const least = Math.min(...cost.values());
  return new Map([...cost].map(([id, value]) => [id, Math.exp(value - least)]));
}
