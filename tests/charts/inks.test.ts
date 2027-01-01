import { describe, expect, it } from "vitest";
import { inkOf, INKS, type Ink } from "@/components/charts/inks";
import { INDICATORS } from "@/workspaces/world-statistics/config/indicators";

const charts = INDICATORS.flatMap((def) => [
  ...Object.entries(def.regions).map(([region, specs]) => ({ name: `${def.key}:${region}`, labels: (specs ?? []).map((s) => s.label) })),
  { name: `${def.key}:compare`, labels: (def.compare ?? []).map((s) => s.label) },
]);

describe("colours with a meaning", () => {
  it("never gives two lines of one chart the same colour", () => {
    // Longer lists are bars or tiles, or show their first lines only.
    const clashes = charts.filter((c) => c.labels.length <= INKS.length).flatMap(({ name, labels }) => {
      const inks = labels.map((l) => inkOf(l, labels.length === 1)).filter((i): i is Ink => INKS.includes(i as Ink));
      return new Set(inks).size === inks.length ? [] : [`${name}: ${labels.map((l) => `${l}=${inkOf(l, false) ?? "-"}`).join(", ")}`];
    });
    expect(clashes).toEqual([]);
  });

  it("keeps the colour of a place on every chart", () => {
    expect(inkOf("Sweden", false)).toBe("yellow");
    expect(inkOf("United States", false)).toBe("blue");
  });
});
