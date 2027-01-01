import { describe, expect, it } from "vitest";
import { periodStart } from "@/lib/periods";

const from = (day: string, period: Parameters<typeof periodStart>[0]) => {
  const start = periodStart(period, new Date(`${day}T12:00:00`));
  return [start.getFullYear(), start.getMonth() + 1, start.getDate()];
};

describe("the first day of a window", () => {
  it("is the same day some months earlier", () => {
    expect(from("2027-01-15", "1m")).toEqual([2026, 12, 15]);
    expect(from("2027-01-01", "1y")).toEqual([2026, 1, 1]);
  });

  it("is the last day of a month that is too short for it", () => {
    expect(from("2027-03-31", "1m")).toEqual([2027, 2, 28]);
    expect(from("2027-05-31", "3m")).toEqual([2027, 2, 28]);
    expect(from("2028-02-29", "1y")).toEqual([2027, 2, 28]);
  });
});
