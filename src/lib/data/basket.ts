import type { Observation } from "@/lib/types";

/** One line for several shares, the way index companies do it. Pure, so tests can run it on made-up prices. */

export interface BasketShare {
  prices: Observation[];
  /** Units of the share's currency for one unit of the common currency. */
  rate?: Observation[];
  /** Shares in issue. Needed when companies are weighed by size. */
  count?: number;
}

const REBALANCED = new Set(["03", "06", "09", "12"]);

/** Gives the newest value at or before each day. Days have to be asked in order. */
function reader(points: Observation[]) {
  let at = -1;
  return (day: string) => {
    while (at + 1 < points.length && points[at + 1][0] <= day) at++;
    return at < 0 ? null : points[at][1];
  };
}

/** Every listed company counts equally. */
export const equalWeights = (prices: (number | null)[]): number[] => {
  const listed = prices.filter((p) => p !== null).length;
  return prices.map((p) => (p === null ? 0 : 1 / listed));
};

/**
 * Larger companies count more, but none more than `cap`. What is cut off goes to
 * the others in proportion to their size, until nobody is above the limit.
 */
export function cappedWeights(sizes: number[], cap: number): number[] {
  const weights = sizes.map(() => 0);
  const fixed = new Set<number>();
  const listed = sizes.filter((s) => s > 0).length;
  const limit = Math.max(cap, listed ? 1 / listed : 1);
  for (;;) {
    const free = sizes.reduce((sum, s, i) => (fixed.has(i) ? sum : sum + s), 0);
    const left = 1 - fixed.size * limit;
    let again = false;
    sizes.forEach((s, i) => {
      if (fixed.has(i)) return;
      weights[i] = free > 0 ? (s / free) * left : 0;
    });
    sizes.forEach((_, i) => {
      if (fixed.has(i) || weights[i] <= limit + 1e-12) return;
      fixed.add(i);
      weights[i] = limit;
      again = true;
    });
    if (!again) return weights;
  }
}

/**
 * The value of a portfolio that starts at 100. Its weights are set again on the
 * first trading day of March, June, September and December, and between those days
 * they follow the prices. A company joins on the first such day after its listing,
 * so its arrival never makes the line jump.
 */
export function rebalancedBasket(shares: BasketShare[], from: string, weigh: (prices: (number | null)[]) => number[]): Observation[] {
  const days = [...new Set(shares.flatMap((s) => s.prices.map(([d]) => d)))].filter((d) => d >= from).sort();
  const readers = shares.map((s) => ({ price: reader(s.prices), rate: s.rate && reader(s.rate) }));
  let units: number[] | null = null;
  const out: Observation[] = [];
  days.forEach((day, i) => {
    const prices = readers.map(({ price, rate }) => {
      const p = price(day);
      const r = rate ? rate(day) : 1;
      return p === null || !r ? null : p / r;
    });
    const value = units ? units.reduce((sum, u, k) => sum + (u ? u * prices[k]! : 0), 0) : 100;
    const month = day.slice(5, 7);
    if (!units || (month !== days[i - 1].slice(5, 7) && REBALANCED.has(month))) {
      if (prices.every((p) => p === null)) return;
      const weights = weigh(prices);
      units = prices.map((p, k) => (p === null ? 0 : (value * weights[k]) / p));
    }
    out.push([day, Number(value.toFixed(3))]);
  });
  return out;
}
