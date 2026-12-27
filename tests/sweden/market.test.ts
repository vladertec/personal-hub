import { describe, expect, it } from "vitest";
import ads from "@/data/sweden-ads.json";
import type { Observation } from "@/lib/types";
import { againstYearAgo, yearlyMean } from "@/workspaces/sweden/domain/market";
import { addMonths, lastFullMonth, monthsBetween, yearChange } from "@/workspaces/sweden/domain/months";
import { monthlyTax, tableFor } from "@/workspaces/sweden/domain/tax";

describe("months", () => {
  it("steps over the end of a year in both directions", () => {
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-12", 0)).toBe("2026-12");
    expect(monthsBetween("2025-11", "2026-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
  it("never calls the running month complete", () => {
    expect(lastFullMonth(new Date("2026-12-31T23:00:00Z"))).toBe("2026-11");
    expect(lastFullMonth(new Date("2027-01-01T00:00:00Z"))).toBe("2026-12");
  });
});

describe("comparison with a year ago", () => {
  const months = (count: number, value: (i: number) => number): Observation[] => Array.from({ length: count }, (_, i) => [`${addMonths("2024-01", i)}-01`, value(i)]);

  it("sets the last months against the same months of the year before", () => {
    const view = againstYearAgo(months(24, (i) => (i < 12 ? 100 : 80)), 3)!;
    expect(view.now).toBe(240);
    expect(view.before).toBe(300);
    expect(view.change).toBeCloseTo(-20);
  });
  it("says nothing without a full year before, or when that year was empty", () => {
    expect(againstYearAgo(months(14, () => 5), 3)).toBeNull();
    expect(againstYearAgo(months(24, (i) => (i < 12 ? 0 : 5)), 3)).toBeNull();
    expect(yearChange(30, 19)).toBeNull();
    expect(yearChange(30, 20)).toBeCloseTo(50);
  });
  it("averages twelve months, starting with the first full year", () => {
    const mean = yearlyMean(months(13, (i) => i));
    expect(mean).toEqual([["2024-12-01", 6], ["2025-01-01", 7]]);
  });
});

describe("tax on a salary", () => {
  it("rounds the municipal rate to a table the way the tax agency does", () => {
    expect(tableFor(30.62)).toBe(31);
    expect(tableFor(32.5)).toBe(32);
    expect(tableFor(32.51)).toBe(33);
    expect(tableFor(32.49)).toBe(32);
  });
  it("reads kronor from the lower lines and per cent from the upper ones", () => {
    const lines = [{ to: 30_000, tax: 5_000 }, { to: 80_000, tax: 18_000 }, { to: 90_000, share: 34 }];
    expect(monthlyTax(30_000, lines)).toBe(5_000);
    expect(monthlyTax(30_001, lines)).toBe(18_000);
    expect(monthlyTax(80_050, lines)).toBe(27_217);
    expect(monthlyTax(90_001, lines)).toBeNull();
    expect(monthlyTax(0, lines)).toBeNull();
  });
});

describe("the saved months of job ads", () => {
  it.each(["stockholm", "sweden"] as const)("%s has every month once, and no part larger than the whole", (area) => {
    const rows = Object.entries(ads[area] as Record<string, (number | null)[]>);
    const months = rows.map(([month]) => month);
    expect(months).toEqual(monthsBetween(months[0], ads.through));
    for (const [month, [all, ...parts]] of rows) {
      expect(parts, month).toHaveLength(ads.columns.length - 1);
      expect(all, month).toBeGreaterThan(100);
      for (const part of parts) if (part !== null) expect(part, month).toBeLessThan(all!);
    }
  });
  it("counts Stockholm as a part of Sweden", () => {
    const country = ads.sweden as Record<string, (number | null)[]>;
    for (const [month, row] of Object.entries(ads.stockholm as Record<string, (number | null)[]>)) row.forEach((n, i) => n !== null && expect(n, month).toBeLessThanOrEqual(country[month][i]!));
  });
});
