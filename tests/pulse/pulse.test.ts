import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getIndicator } from "@/features/pulse/config/indicators";
import { HIGHLIGHT_NAMES, PULSE_SERIES, SECTORS, type Sector } from "@/features/pulse/config/sectors";
import { WARNING_RULES } from "@/features/pulse/config/warnings";
import { byDirection } from "@/features/pulse/domain/direction";
import { knownAt, levelOf, monthlyDates, pulseOf } from "@/features/pulse/domain/pulse";
import { buildPulse, PULSE_FORM, PULSE_IDS } from "@/features/pulse/server/pulse";
import { getSeriesEntry } from "@/lib/data/registry";
import type { SeriesResult } from "@/lib/types";
import { getSection } from "@/workspaces/world-statistics/config/sections";
import { months, noise, series } from "../helpers";

const TODAY = "2026-12-20";
const LENGTH = 420;
const START = "1992-01-01";

/** A walk that is pulled back to 100, with an optional push in the last months. */
function wave(seed: number, push = 0, last = 3): number[] {
  const next = noise(seed);
  let x = 0;
  return Array.from({ length: LENGTH }, (_, i) => 100 + (x = 0.95 * x + next()) + (i >= LENGTH - last ? (push * (i - (LENGTH - last) + 1)) / last : 0));
}

const members = ["a", "b", "c", "d"];
const sector = (good: (1 | -1)[] = [1, 1, 1, 1]): Sector => ({
  id: "economy", tone: "economy", icon: "economy", emoji: "", title: { en: "", uk: "", ru: "" }, short: { en: "", uk: "", ru: "" }, href: "/", words: "health", highlights: [],
  members: members.map((id, i) => ({ series: id, read: "level", good: good[i] })),
});
const data = (push: number): Record<string, SeriesResult> => Object.fromEntries(members.map((id, i) => [id, series(months(START, wave(i + 1, push)))]));

describe("configuration", () => {
  it("uses only series that exist", () => {
    expect(PULSE_IDS.filter((id) => !getSeriesEntry(id))).toEqual([]);
    expect(WARNING_RULES.map((r) => r.series).filter((id) => !PULSE_IDS.includes(id))).toEqual([]);
  });
  it("has a name for everything it shows", () => {
    expect(PULSE_SERIES.filter((id) => !getIndicator(id) && !HIGHLIGHT_NAMES[id])).toEqual([]);
  });
  it("links every sector to a page that exists", () => {
    for (const s of SECTORS) {
      const [, project, page] = s.href.split("/");
      if (project === "world-statistics") expect(getSection(page), s.href).toBeDefined();
    }
  });
});

describe("sector verdicts", () => {
  it("sees a broad rise as an improvement and a broad fall as the opposite", () => {
    const up = pulseOf(sector(), data(12), TODAY);
    const down = pulseOf(sector(), data(-12), TODAY);
    expect(["improving", "turning-up"]).toContain(up.state);
    expect(["worsening", "turning-down"]).toContain(down.state);
    expect(up.score!).toBeGreaterThan(80);
    expect(down.score!).toBeLessThan(20);
  });

  it("turns the scale round for figures where less is better", () => {
    expect(pulseOf(sector([-1, -1, -1, -1]), data(12), TODAY).score!).toBeLessThan(20);
  });

  it("says nothing when most figures are missing", () => {
    const { a, b } = data(12);
    expect(pulseOf(sector(), { a, b }, TODAY)).toMatchObject({ state: "unknown", score: null });
    expect(pulseOf(sector(), {}, TODAY).state).toBe("unknown");
  });

  it("does not look ahead: a past day looks the same without the later data", () => {
    const all = data(0);
    const then = "2025-12-20";
    const cut = Object.fromEntries(Object.entries(all).map(([id, s]) => [id, { ...s, observations: s.observations.filter(([d]) => d < "2025-12") }]));
    expect(pulseOf(sector(), cut, then)).toEqual(pulseOf(sector(), all, then));
  });

  it("knows a figure only after it was published", () => {
    const s = series(months("2026-01-01", [1, 2, 3]), "M", 20);
    expect(knownAt(s, s.observations, ["2026-02-10", "2026-02-25", "2026-03-25"])).toEqual([null, 1, 2]);
  });

  it("forgets a series that stopped", () => {
    const s = series(months("2026-01-01", [1]), "M", 0);
    expect(knownAt(s, s.observations, ["2026-12-20"])).toEqual([null]);
  });

  it("steps month by month and survives short months", () => {
    expect(monthlyDates("2026-03-31", 3)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
  });

  it("has five levels", () => {
    expect([0, 19, 20, 40, 60, 80, 100].map(levelOf)).toEqual([1, 1, 2, 3, 4, 5, 5]);
  });

  it("puts every sector into exactly one group", () => {
    const states = [["jobs", "turning-up"], ["prices", "worsening"], ["trade", "stable"], ["crypto", "unknown"]] as const;
    expect(byDirection(states.map(([id, state]) => ({ id, state })))).toEqual({ up: ["jobs"], down: ["prices"], same: ["trade"], unknown: ["crypto"] });
  });
});

describe("the answer as a whole", () => {
  /** Every field there is, and every name a page looks up. */
  function form(value: unknown, path = "", seen = new Set<string>()): Set<string> {
    if (Array.isArray(value)) value.forEach((v) => form(v, `${path}[]`, seen));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) form(v, `${path}.${k}`, seen.add(k === "id" ? `${path}=${v}` : `${path}.${k}`));
    return seen;
  }

  it("puts a figure whose publisher has stopped behind the current ones", () => {
    const all = Object.fromEntries(PULSE_IDS.map((id, i) => [id, series(months(START, wave(i + 1, 5)))]));
    const shown = () => buildPulse(all, TODAY).sectors.find((s) => s.id === "luxury")!.highlights.map((h) => h.id);
    expect(shown()).toEqual(["luxury_sales.world", "bag_prices.world", "luxury_shares.world"]);
    all["bag_prices.world"].freshness = "outdated";
    expect(shown()).toEqual(["luxury_sales.world", "luxury_shares.world", "bag_prices.world"]);
  });

  it("gets a new number when its form changes, so a new version does not meet an answer it cannot read", () => {
    const all = Object.fromEntries(PULSE_IDS.map((id, i) => [id, series(months(START, wave(i + 1, 5)))]));
    const now = createHash("sha1").update([...form(buildPulse(all, TODAY))].sort().join("\n")).digest("hex").slice(0, 10);
    // Changed? Raise PULSE_FORM and write the new pair here.
    expect([PULSE_FORM, now]).toEqual([1, "6d82b15a55"]);
  });
});
