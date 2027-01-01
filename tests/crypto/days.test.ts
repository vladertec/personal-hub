import { describe, expect, it } from "vitest";
import { closedDay } from "@/workspaces/crypto-intelligence/services/daily";
import { withNewest } from "@/workspaces/crypto-intelligence/services/global";

type Row = Parameters<typeof withNewest>[0][number];
const row = (t: string, cap: number) => ({ t, cap }) as Row;

describe("the day a crypto figure belongs to", () => {
  it("is the day before for a price taken at midnight, and today for the price of this moment", () => {
    expect(closedDay(Date.UTC(2027, 0, 1))).toBe("2026-12-31");
    expect(closedDay(Date.UTC(2027, 0, 1, 0, 4))).toBe("2026-12-31");
    expect(closedDay(Date.UTC(2027, 0, 1, 13, 20))).toBe("2027-01-01");
  });
});

describe("the last day of the whole market", () => {
  const days = [row("2026-12-30", 1), row("2026-12-31", 2), row("2027-01-01", 3)];

  it("is the newest hourly total, once", () => {
    expect(withNewest(days, [row("2027-01-01T11:00:00Z", 8), row("2027-01-01T12:00:00Z", 9)])).toEqual([row("2026-12-30", 1), row("2026-12-31", 2), row("2027-01-01", 9)]);
    expect(withNewest(days, [row("2027-01-02T01:00:00Z", 9)]).at(-1)).toEqual(row("2027-01-02", 9));
  });

  it("stays as it is without newer hours", () => {
    expect(withNewest(days, [])).toBe(days);
    expect(withNewest(days, [row("2026-12-31T23:00:00Z", 9)])).toBe(days);
  });
});
