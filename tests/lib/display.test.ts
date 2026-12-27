import { describe, expect, it } from "vitest";
import { thinDaily } from "@/lib/data/thin";
import type { Observation, SeriesResult } from "@/lib/types";
import type { Dict } from "@/shared/i18n";
import { translator } from "@/shared/i18n/translate";
import { PLAIN } from "@/workspaces/world-statistics/config/plain";
import { getIndicator } from "@/workspaces/world-statistics/config/indicators";
import { regionFor } from "@/workspaces/world-statistics/config/region";

describe("text with numbers", () => {
  const { t } = translator("en", { x: "Known for {n} years" } as unknown as Dict);
  it("shows a dash for a number that never arrived, never the word undefined", () => {
    expect(t("x" as never, { n: 12 })).toBe("Known for 12 years");
    expect(t("x" as never, { n: undefined as never })).toBe("Known for — years");
    expect(t("x" as never, { n: NaN })).toBe("Known for — years");
  });
});

describe("the region a chart opens with", () => {
  it("is the chosen one where there are figures for it, and never a country in place of the world without a name", () => {
    const cpi = getIndicator("cpi")!;
    expect(regionFor(cpi, "us")).toBe("us");
    expect(regionFor(cpi, null)).toBe("world");
    const claims = getIndicator("jobless_claims")!;
    expect(claims.regions.world).toBeUndefined();
    expect(regionFor(claims, "world")).toBe(PLAIN.jobless_claims.home);
  });
});

describe("a lighter copy of a daily history", () => {
  const start = Date.parse("2015-01-01");
  const days: Observation[] = Array.from({ length: 4000 }, (_, i) => [new Date(start + i * 86_400_000).toISOString().slice(0, 10), i]);
  const series = { frequency: "D", observations: days } as SeriesResult;
  it("keeps every day of the last year, the last day of each earlier week, and the ends", () => {
    const thin = thinDaily(series).observations;
    expect(thin.at(-1)).toEqual(days.at(-1));
    expect(thin.slice(-365)).toEqual(days.slice(-365));
    expect(thin.length).toBeLessThan(1000);
    expect(new Date(thin[10][0]).getUTCDay()).toBe(0);
  });
  it("leaves monthly and short series alone", () => {
    expect(thinDaily({ ...series, frequency: "M" }).observations).toHaveLength(4000);
    expect(thinDaily({ ...series, observations: days.slice(0, 300) }).observations).toHaveLength(300);
  });
});
