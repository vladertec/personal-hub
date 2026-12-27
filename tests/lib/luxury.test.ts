import { describe, expect, it } from "vitest";
import sales from "@/data/luxury-sales.json";
import { salesGrowth, shareOfViews, type SalesFile } from "@/lib/data/luxury";
import { warmSeries } from "@/lib/server/warm";

const file = sales as unknown as SalesFile;

describe("luxury sales", () => {
  it("weighs companies by last year's sales", () => {
    const two: SalesFile = {
      updated: "2026-01-01",
      companies: {
        lvmh: { name: "A", sources: [], quarters: { "2025-Q1": [10, 110], "2025-Q2": [0, 100] } },
        kering: { name: "B", sources: [], quarters: { "2025-Q1": [-10, 270] } },
      },
    };
    // 100 grew by 10, 300 lost 30: 20 less out of 400. The second quarter has only one company.
    expect(salesGrowth(two, "together")).toEqual([["2025-01-01", -5]]);
    expect(salesGrowth(two, "lvmh")).toEqual([["2025-01-01", 10], ["2025-04-01", 0]]);
  });

  it("has a readable file: quarters in order, a source for every company, believable figures", () => {
    for (const [id, company] of Object.entries(file.companies)) {
      const quarters = Object.keys(company.quarters);
      expect(quarters, id).toEqual([...quarters].sort());
      expect(quarters.every((q) => /^\d{4}-Q[1-4]$/.test(q)), id).toBe(true);
      expect(company.sources.length, id).toBeGreaterThan(0);
      for (const [q, [growth, revenue]] of Object.entries(company.quarters)) {
        expect(Math.abs(growth), `${id} ${q}`).toBeLessThan(150);
        expect(revenue, `${id} ${q}`).toBeGreaterThan(0);
      }
    }
    expect(salesGrowth(file, "together").length).toBeGreaterThan(8);
  });
});

it("measures interest against all page views, so a busier Wikipedia changes nothing", () => {
  const month = (i: number) => `2025-0${i}-01`;
  const views = [[month(1), 10], [month(2), 20], [month(3), 30]] as [string, number][];
  const totals = [[month(1), 1000], [month(2), 2000], [month(3), 3000]] as [string, number][];
  expect(shareOfViews([views], [totals])).toEqual([[month(3), 10_000]]);
});

it("knows every series the daily job loads", () => {
  const unknown = warmSeries().filter((s) => !s.spec).map((s) => s.id);
  expect(unknown).toEqual([]);
});
