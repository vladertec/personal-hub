import { describe, expect, it } from "vitest";
import { yearBefore, yearVerdict } from "@/lib/verdict";
import { months } from "../helpers";

const steps = (last: number) => months("2015-01-01", [...Array.from({ length: 120 }, (_, i) => Math.floor(i / 12) % 2), ...Array(12).fill(last)]);

describe("yearly verdict", () => {
  it("knows which way is good", () => {
    expect(yearVerdict(steps(3), "M", 1)).toBe("better");
    expect(yearVerdict(steps(3), "M", -1)).toBe("worse");
    expect(yearVerdict(steps(3), "M", 0)).toBeNull();
  });
  it("calls a change below half of the usual one the same", () => {
    expect(yearVerdict(steps(1.3), "M", 1)).toBe("same");
  });
  it("judges a target by the distance from it", () => {
    expect(yearVerdict(steps(3), "M", "target", 3)).toBe("better");
    expect(yearVerdict(steps(3), "M", "target", 1)).toBe("worse");
  });
  it("compares yearly figures only with the year before", () => {
    expect(yearBefore([["2023-01-01", 1], ["2025-01-01", 2]], "A")).toBeNull();
    expect(yearBefore([["2024-01-01", 1], ["2025-01-01", 2]], "A")).toEqual(["2024-01-01", 1]);
  });
});
