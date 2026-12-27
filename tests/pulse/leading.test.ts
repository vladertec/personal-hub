import { describe, expect, it } from "vitest";
import type { Indicator } from "@/features/pulse/config/indicators";
import { leadingShare, leadingSigns } from "@/features/pulse/domain/leading";
import { months, series } from "../helpers";

const name = { en: "", uk: "", ru: "" };
const sign = (id: string, part: Partial<Indicator> = {}): Indicator => ({ id, name, change: "diff", good: 1, leading: true, ...part });
const rising = series(months("2026-01-01", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]));

describe("leading signs", () => {
  it("compares the last full month with half a year before", () => {
    const signs = leadingSigns([sign("up"), sign("strain", { good: -1 }), sign("curve", { neutral: 20 })], { up: rising, strain: rising, curve: rising }, "2026-12-20");
    expect(signs.map((s) => s.improving)).toEqual([true, false, false]);
  });
  it("uses only what was published by the end of the month", () => {
    // Published 40 days after its month, so the peak of November is not known yet.
    const late = { ...series(months("2026-01-01", [5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 90])), lag: 40 };
    expect(leadingSigns([sign("late")], { late }, "2026-12-20")[0]).toMatchObject({ improving: null, known: true });
  });
  it("gives no say to a series that stopped", () => {
    const stopped = series(months("2025-01-01", [1, 2, 3]));
    expect(leadingSigns([sign("x")], { x: stopped }, "2026-12-20")[0].known).toBe(false);
  });
  it("draws no conclusion from a few signs", () => {
    const known = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), improving: i % 2 === 0, known: true }));
    expect(leadingShare(known(4))).toBeNull();
    expect(leadingShare(known(6))).toEqual({ better: 3, total: 6 });
  });
});
