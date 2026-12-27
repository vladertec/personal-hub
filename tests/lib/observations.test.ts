import { describe, expect, it } from "vitest";
import { FINEST_STEP, timeTicks } from "@/components/charts/timeTicks";
import { dropImpossible } from "@/lib/data/present";
import { withGaps } from "@/lib/observations";
import type { Observation } from "@/lib/types";

const yearly = (from: number, values: number[]): Observation[] => values.map((v, i) => [`${from + i}-01-01`, v]);

describe("impossible values", () => {
  it("drops shares that cannot be true and reports which years", () => {
    const { observations, dropped } = dropImpossible("% of GDP", yearly(2003, [2.01, 1.96, 62126469, 120739713, 2.14]));
    expect(observations.map(([, v]) => v)).toEqual([2.01, 1.96, 2.14]);
    expect(dropped).toEqual({ count: 2, from: "2005-01-01", to: "2006-01-01" });
  });
  it("leaves high debt and hyperinflation alone", () => {
    expect(dropImpossible("% of GDP", yearly(2000, [90, 264])).dropped).toBeUndefined();
    expect(dropImpossible("% y/y", yearly(1993, [4734.9])).observations).toHaveLength(1);
  });
});

describe("gaps", () => {
  it("breaks a line across missing decades, not across a skipped survey year", () => {
    expect(withGaps([["2021-01-01", 7], ["2023-01-01", 8]], "A")).toHaveLength(2);
    expect(withGaps([["2004-01-01", 2], ["2017-01-01", 2.1]], "A").map(([, v]) => v)).toEqual([2, null, 2.1]);
  });
});

describe("axis", () => {
  it("never labels months on a yearly chart", () => {
    const ticks = timeTicks(Date.UTC(2021, 0, 1), Date.UTC(2025, 0, 1), 12, false, FINEST_STEP.A);
    expect(ticks.map((x) => new Date(x).toISOString().slice(0, 7))).toEqual(["2021-01", "2022-01", "2023-01", "2024-01", "2025-01"]);
  });
});
