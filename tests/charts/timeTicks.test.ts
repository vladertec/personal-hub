import { describe, expect, it } from "vitest";
import { timeTicks } from "@/components/charts/timeTicks";

const at = (d: string) => Date.parse(`${d}T00:00:00Z`);
const show = (ticks: number[]) => ticks.map((x) => new Date(x).toISOString().slice(0, 10));

describe("timeTicks", () => {
  it("uses round years for long histories", () => {
    expect(show(timeTicks(at("1986-04-01"), at("2026-11-01"), 10))).toEqual(["1990-01-01", "1995-01-01", "2000-01-01", "2005-01-01", "2010-01-01", "2015-01-01", "2020-01-01", "2025-01-01"]);
  });
  it("shows quarters inside a couple of years and always includes the new year", () => {
    expect(show(timeTicks(at("2025-02-10"), at("2026-06-01"), 8))).toEqual(["2025-04-01", "2025-07-01", "2025-10-01", "2026-01-01", "2026-04-01"]);
  });
  it("keeps the last days of a month from crowding the next one", () => {
    expect(show(timeTicks(at("2026-10-20"), at("2026-12-05"), 8))).toEqual(["2026-10-22", "2026-11-01", "2026-11-08", "2026-11-15", "2026-11-22", "2026-12-01"]);
  });
  it("puts dates of a long intraday chart at the reader's midnight", () => {
    const ticks = timeTicks(at("2026-09-26"), at("2026-12-26"), 12, true);
    expect(ticks.length).toBeGreaterThan(5);
    for (const tick of ticks) expect(new Date(tick).getHours()).toBe(0);
  });
  it("asks for at most one label more than fits, the one at the edge", () => {
    for (const days of [1, 3, 10, 40, 100, 400, 2000, 9000, 30000]) {
      for (const max of [2, 5, 12]) {
        for (const intraday of [false, true]) {
          const ticks = timeTicks(at("2026-12-20") - days * 86_400_000, at("2026-12-20"), max, intraday);
          expect(ticks.length).toBeLessThanOrEqual(max + 1);
          expect([...ticks].sort((a, b) => a - b)).toEqual(ticks);
        }
      }
    }
  });
});
