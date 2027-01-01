import { describe, expect, it } from "vitest";
import { soundObservations, soundTable } from "@/lib/data/check";
import type { Observation } from "@/lib/types";

const NOW = Date.UTC(2027, 0, 1);
const months = (values: number[]): Observation[] => values.map((v, i) => [`2026-${String(i + 1).padStart(2, "0")}-01`, v]);
const good = months([10, 11, 10, 12, 11, 10, 11, 12]);

describe("check of a new download", () => {
  it("passes a sound list unchanged", () => expect(soundObservations(good, good, NOW)).toEqual(good));

  it("puts dates in order, keeps the later of two and leaves out what is no number", () => {
    const messy = [["2026-03-01", 3], ["2026-01-01", 1], ["2026-02-01", NaN], ["2026-01-01", 2], ["soon", 5], ["2026-13-45", 5]] as Observation[];
    expect(soundObservations(messy, undefined, NOW)).toEqual([["2026-01-01", 2], ["2026-03-01", 3]]);
  });

  it("refuses nothing, the future, a cut file and a lost decimal point", () => {
    expect(() => soundObservations([], undefined, NOW)).toThrow("no readable");
    expect(() => soundObservations([...good, ["2027-06-01", 11]], undefined, NOW)).toThrow("future");
    expect(() => soundObservations(good.slice(0, 4), good, NOW)).toThrow("instead of 8");
    expect(() => soundObservations([...good, ["2026-09-01", 1100]], good, NOW)).toThrow("after values near");
    expect(() => soundObservations([...good, ["2026-09-01", 0.11]], good, NOW)).toThrow("after values near");
  });

  it("lets real shocks through", () => {
    // Claims for unemployment benefits in March 2020 rose twelve times in a week.
    expect(soundObservations(months([211, 217, 220, 211, 282, 210, 211, 3307]), undefined, NOW)).toHaveLength(8);
    // Rates may cross zero.
    expect(soundObservations(months([0.1, 0.05, -0.1, -0.5, 0.01, 0.2, 0.1, 4]), undefined, NOW)).toHaveLength(8);
  });

  it("keeps the last good copy of one bad column and the rest of the file", () => {
    const table = soundTable({ a: good, b: good.slice(0, 2), c: [] }, { a: good, b: good }, NOW);
    expect(table).toEqual({ a: good, b: good });
    expect(() => soundTable({ a: [] }, undefined, NOW)).toThrow("no readable series");
  });

  it("lets yearly figures and small numbers move by any factor", () => {
    const years = [1200, 900, 1100, 1000, 950, 1050, 980, 61000].map((v, i): Observation => [`${2018 + i}-01-01`, v]);
    expect(soundObservations(years, undefined, NOW)).toHaveLength(8);
    expect(soundObservations(months([5, 1, 4, 2, 5, 3, 4, 0.05]), undefined, NOW)).toHaveLength(8);
  });

  it("keeps the years a publisher has cut off when the rest agrees", () => {
    const long = Array.from({ length: 10 }, (_, i): Observation => [`${2017 + i}-01-01`, 10 + i]);
    expect(soundObservations(long.slice(-4), long, NOW)).toEqual(long);
    expect(() => soundObservations(long.slice(-4).map(([d, v]): Observation => [d, v * 2]), long, NOW)).toThrow("instead of 10");
  });
});
