import { expect, it } from "vitest";
import { applyTransform } from "@/lib/data/present";
import type { SeriesSpec } from "@/lib/server/providers/specs";
import { getIndicator } from "@/workspaces/world-statistics/config/indicators";
import { METAL_KEYS } from "@/workspaces/world-statistics/config/indicators.metals";
import { getSection } from "@/workspaces/world-statistics/config/sections";

it("gives every tile the price of its own metal", () => {
  const together = getIndicator("metals")!.regions.world!;
  expect(getSection("metals")!.indicators).toEqual(METAL_KEYS);
  expect(together.map((spec) => spec.label)).toEqual(METAL_KEYS.map((key) => getIndicator(key)!.title.en));
});

it("compares only prices of one source that start on one day", () => {
  for (const key of METAL_KEYS) {
    const specs = getIndicator(key)!.compare!;
    for (const field of ["provider", "freq", "from"] as const) expect(new Set(specs.map((spec) => spec[field])).size, `${key}, ${field}`).toBe(1);
  }
});

it("turns the price of a pound into the price of a tonne", () => {
  expect(applyTransform({ transform: "tonne" } as SeriesSpec, [["2026-12-24", 5.5]])).toEqual([["2026-12-24", 12125.4]]);
});
