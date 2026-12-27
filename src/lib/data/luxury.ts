import type { Observation } from "@/lib/types";

/** Calculations of the luxury page. Pure, so tests can run them on made-up numbers. */

export interface SalesFile {
  updated: string;
  companies: Record<string, { name: string; sources: string[]; quarters: Record<string, number[]> }>;
}

export type SalesOf = "together" | "lvmh" | "hermes" | "kering" | "richemont";

const quarterStart = (quarter: string) => `${quarter.slice(0, 4)}-${String(Number(quarter.slice(6)) * 3 - 2).padStart(2, "0")}-01`;

/** Yearly sales growth by quarter. "together" weighs every company by its revenue and needs all of them. */
export function salesGrowth(file: SalesFile, of: SalesOf): Observation[] {
  const companies = Object.values(file.companies);
  if (of !== "together") return Object.entries(file.companies[of].quarters).map(([q, [growth]]) => [quarterStart(q), growth]);
  return Object.keys(companies[0].quarters)
    .filter((q) => companies.every((c) => c.quarters[q]))
    .map((q) => {
      // Growth is measured against last year's sales, so those are the right weights.
      const before = companies.map((c) => c.quarters[q][1] / (1 + c.quarters[q][0] / 100));
      const gained = companies.reduce((sum, c, i) => sum + (before[i] * c.quarters[q][0]) / 100, 0);
      return [quarterStart(q), Number(((gained / before.reduce((a, b) => a + b, 0)) * 100).toFixed(1))];
    });
}

const ROLL = 3;

/** Views of the brands' pages for every million page views, averaged over three months. */
export function shareOfViews(views: Observation[][], totals: Observation[][]): Observation[] {
  const sum = (rows: Observation[][], date: string) => rows.reduce((a, r) => a + (new Map(r).get(date) ?? NaN), 0);
  const dates = totals[0].map(([d]) => d).filter((d) => Number.isFinite(sum(totals, d)) && Number.isFinite(sum(views, d)));
  const share = dates.map((d) => (sum(views, d) / sum(totals, d)) * 1e6);
  return dates.slice(ROLL - 1).map((d, i) => [d, Number((share.slice(i, i + ROLL).reduce((a, b) => a + b, 0) / ROLL).toFixed(2))]);
}
