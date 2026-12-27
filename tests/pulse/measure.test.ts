import { describe, expect, it } from "vitest";
import { drawdown, trailingRank, yearChange } from "@/features/pulse/domain/measure";
import type { Observation } from "@/lib/types";
import { months } from "../helpers";

describe("measures", () => {
  it("matches a year back by date", () => {
    const obs: Observation[] = [["2025-01-03", 100], ["2025-06-06", 90], ["2026-01-02", 120]];
    expect(yearChange(obs, "W", "pct")).toEqual([["2026-01-02", expect.closeTo(20, 10)]]);
    expect(yearChange(obs.slice(1), "W", "pct")).toEqual([]);
  });

  it("measures the fall from the highest value of the last year", () => {
    const dd = drawdown(months("2024-01-01", [...Array(12).fill(100), 200, ...Array(14).fill(150)]));
    expect(dd[0]).toEqual(["2025-01-01", 0]);
    expect(dd[1][1]).toBe(-25);
    // The peak of January 2025 leaves the window after a year.
    expect(dd.at(-1)).toEqual(["2026-03-01", 0]);
  });

  it("ranks without looking at the value itself or anything later", () => {
    const obs = months("2020-01-01", Array.from({ length: 40 }, (_, i) => i));
    const full = trailingRank(obs);
    expect(full[0]).toEqual(["2023-01-01", 100]);
    expect(trailingRank(obs.slice(0, 38))).toEqual(full.slice(0, 2));
  });
});
