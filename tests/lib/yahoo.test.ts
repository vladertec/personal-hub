import { describe, expect, it } from "vitest";
import { tradingDay } from "@/lib/server/providers/yahoo";

const at = (iso: string) => Date.parse(iso) / 1000;

describe("tradingDay", () => {
  it("keeps summer futures bars on their own day all year round", () => {
    expect(tradingDay(at("2020-08-07T04:00:00Z"), "America/New_York")).toBe("2020-08-07");
    expect(tradingDay(at("2020-12-07T05:00:00Z"), "America/New_York")).toBe("2020-12-07");
  });
  it("uses the exchange's date, not the UTC one", () => {
    expect(tradingDay(at("2026-07-01T23:00:00Z"), "Europe/London")).toBe("2026-07-02");
    expect(tradingDay(at("2026-07-02T01:30:00Z"), "Asia/Shanghai")).toBe("2026-07-02");
  });
});
