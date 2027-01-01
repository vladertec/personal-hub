import { describe, expect, it } from "vitest";
import { capCurrency } from "@/lib/currency";
import { dedupeUsClasses, keepUsListing, looseName, withoutClass } from "@/workspaces/world-statistics/services/listingRules";

const row = (symbol: string, name: string, cap: number) => ({ symbol, name, cap, sector: "communications" as const });

describe("company lists", () => {
  it("leaves out bonds and other papers that carry the name of a company", () => {
    for (const name of ["Comcast Holdings ZONES", "Entergy Arkansas LLC First Mortgage Bonds 4.875% Series Due September 1 2066", "Goldman Sachs Group Securities STRATS Trust"])
      expect(keepUsListing(name, "United States"), name).toBe(false);
    expect(keepUsListing("Apple Inc. Common Stock", "United States")).toBe(true);
  });

  it("counts a company with two share classes once", () => {
    const kept = dedupeUsClasses([row("FWONA", "Liberty Media Corporation Series A Common Stock", 27.2e9), row("FWONK", "Liberty Media Corporation Series C Common Stock", 28.3e9)]);
    expect(kept).toHaveLength(1);
    expect(withoutClass("Stora Enso R")).toBe(withoutClass("Stora Enso A"));
    expect(looseName("Industrivärden C")).toBe(looseName("Industrivärden A"));
  });

  it("reads London prices in pence and market values in pounds", () => {
    expect(capCurrency("GBp")).toBe("GBP");
    expect(capCurrency("SEK")).toBe("SEK");
  });
});
