import { COSTED } from "../config/scenarios";
import { SCORED, type AreaScores, type ScoredArea } from "./overview";
import { taskCost } from "./rank";
import { available } from "./recommend";
import type { Board, Model } from "./types";

export const WISHES = [...SCORED, "cheap", "fast"] as const;
export type Wish = ScoredArea | "cheap" | "fast";
/** How much each wish counts, 0 to 3. */
export type Mix = Record<Wish, number>;

export const PLAIN: Mix = { software: 3, agents: 2, computer: 1, reasoning: 1, knowledge: 1, multimodal: 0, cheap: 1, fast: 1 };

export interface Mixed {
  model: Model;
  /** Weighted mean of its marks, 0 to 100. */
  value: number;
  /** Share of the weights for which there is a mark. */
  coverage: number;
}

/**
 * A ranking by the reader's own weights. Areas bring their score of 0 to 100.
 * Cost and speed are ratios, so the mark falls evenly with every doubling: the cheapest or fastest gets 100,
 * and ten times dearer or slower gets 50.
 */
export function mixed(board: Pick<Board, "models" | "results">, scores: AreaScores, mix: Mix): Mixed[] {
  const costs = taskCost(board, COSTED, available);
  const fastest = Math.max(...board.models.filter(available).map((m) => m.speed?.tokens ?? 0));
  const ratio = (times: number) => Math.max(0, 100 - 50 * Math.log10(times));
  const mark = (m: Model, wish: Wish): number | null => {
    if (wish === "cheap") return costs.has(m.id) ? ratio(costs.get(m.id)!) : null;
    if (wish === "fast") return m.speed ? ratio(fastest / m.speed.tokens) : null;
    return scores[wish].find((s) => s.model.id === m.id)?.value ?? null;
  };
  const wanted = WISHES.filter((w) => mix[w] > 0);
  const total = wanted.reduce((s, w) => s + mix[w], 0);
  if (!total) return [];
  return board.models
    .filter(available)
    .flatMap((model) => {
      const marks = wanted.flatMap((w) => {
        const value = mark(model, w);
        return value == null ? [] : [{ value, weight: mix[w] }];
      });
      const weight = marks.reduce((s, x) => s + x.weight, 0);
      return weight / total >= 0.5 ? [{ model, value: marks.reduce((s, x) => s + x.weight * x.value, 0) / weight, coverage: weight / total }] : [];
    })
    .sort((a, b) => b.value - a.value);
}
