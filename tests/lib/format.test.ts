import { describe, expect, it } from "vitest";
import { columnFormat, fmtDate, fmtReading, fmtShort } from "@/lib/format";

describe("columnFormat", () => {
  it("gives a column one number of decimals", () => {
    const f = columnFormat([53.389, 53.4, -7]);
    expect([f(53.389), f(53.4), f(-7)]).toEqual(["53.389", "53.400", "\u22127.000"]);
  });
  it("keeps whole numbers whole and long tails short", () => {
    expect(columnFormat([3, 12])(12)).toBe("12");
    expect(columnFormat([1 / 3])(1 / 3)).toBe("0.3333");
    expect(columnFormat([7286.6025, 950])(7286.6025)).toBe("7,286.6");
  });
});

describe("dates and short numbers", () => {
  it("writes quarters and dates without a doubled full stop", () => {
    expect(fmtDate("2026-10-01", "Q", "en")).toBe("2026 Q4");
    expect(fmtDate("2026-10-01", "Q", "ru")).toBe("IV кв. 2026");
    expect(fmtDate("2026-10-01", "M", "ru")).not.toMatch(/г\.$/);
    expect(fmtDate("2026-10-01", "D", "uk")).not.toMatch(/р\.$/);
  });

  it("writes counted things whole and rates with decimals", () => {
    expect(fmtReading(8, [["2024-01-01", 4], ["2025-01-01", 8]])).toBe("8");
    expect(fmtReading(5, [["2024-01-01", 5.25], ["2025-01-01", 5]])).toBe("5.00");
  });

  it("drops zeros that say nothing", () => {
    expect(fmtShort(81)).toBe("81");
    expect(fmtShort(5.91)).toBe("5.91");
  });
});
