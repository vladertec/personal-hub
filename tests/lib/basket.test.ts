import { describe, expect, it } from "vitest";
import { groupReturn } from "@/lib/basket";
import { cappedWeights, equalWeights, rebalancedBasket } from "@/lib/data/basket";
import type { MarketItem, Observation } from "@/lib/types";

const DAY = 86_400_000;
/** One price per day, given as a function of the day's number. */
const daily = (from: string, days: number, price: (i: number) => number): Observation[] =>
  Array.from({ length: days }, (_, i) => [new Date(Date.parse(from) + i * DAY).toISOString().slice(0, 10), price(i)]);

describe("a line for several shares", () => {
  it("starts at 100 and gives every company the same say", () => {
    const line = rebalancedBasket([{ prices: daily("2025-01-01", 11, (i) => 10 + i) }, { prices: daily("2025-01-01", 11, () => 500) }], "2025-01-01", equalWeights);
    expect(line[0]).toEqual(["2025-01-01", 100]);
    // One doubles, the other stands still.
    expect(line.at(-1)![1]).toBeCloseTo(150, 6);
  });
  it("does not jump when a company is listed later", () => {
    const late = daily("2025-02-10", 60, () => 9_000);
    const line = rebalancedBasket([{ prices: daily("2025-01-01", 100, () => 20) }, { prices: late }], "2025-01-01", equalWeights);
    expect(new Set(line.map(([, v]) => v))).toEqual(new Set([100]));
  });
  it("sets the weights again each quarter", () => {
    // The first doubles before March and then falls by half. With weights left alone the line would end where it began.
    const up = daily("2025-02-27", 6, (i) => (i < 1 ? 10 : i < 3 ? 20 : 10));
    const line = rebalancedBasket([{ prices: up }, { prices: daily("2025-02-27", 6, () => 7) }], "2025-02-27", equalWeights);
    expect(line.map(([, v]) => v)).toEqual([100, 150, 150, 112.5, 112.5, 112.5]);
  });
  it("counts in one currency", () => {
    const share = { prices: daily("2025-01-01", 3, () => 100), rate: daily("2025-01-01", 3, (i) => (i === 2 ? 2 : 1)) };
    expect(rebalancedBasket([share], "2025-01-01", equalWeights).at(-1)![1]).toBe(50);
  });
  it("limits the largest company and hands the rest to the others by size", () => {
    const w = cappedWeights([80, 10, 6, 4], 0.4);
    expect(w[0]).toBeCloseTo(0.4, 9);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(w[2] / w[3]).toBeCloseTo(1.5, 9);
    // With two companies a limit of a tenth cannot be kept, so both get half.
    expect(cappedWeights([90, 10], 0.1)).toEqual([0.5, 0.5]);
  });
});

describe("what a group of companies gained", () => {
  const item = (marketCapUsd: number | null, changePct: number | null, partial = false) => ({ marketCapUsd, changePct, partial }) as MarketItem;
  it("compares the value now with the value then, so winners are not counted twice", () => {
    // 100 became 200 and 100 stayed 100: together 200 became 300.
    expect(groupReturn([item(200, 100), item(100, 0)])).toBeCloseTo(50, 9);
  });
  it("leaves out companies without the whole window, and counts all the same when a size is missing", () => {
    expect(groupReturn([item(200, 100, true), item(100, 10)])).toBeCloseTo(10, 9);
    expect(groupReturn([item(null, 30), item(100, 10)])).toBe(20);
    expect(groupReturn([item(100, null)])).toBeNull();
  });
});
