import { describe, expect, it } from "vitest";
import { recentCross } from "@/workspaces/crypto-intelligence/domain/math";

const slow = Array(9).fill(10);

describe("a crossing of the two averages", () => {
  it("is told for five days", () => {
    expect(recentCross([9, 9, 9, 9, 9, 9, 9, 9, 11], slow)).toBe("golden");
    expect(recentCross([9, 9, 9, 9, 11, 11, 11, 11, 11], slow)).toBe("golden");
    expect(recentCross([11, 11, 11, 11, 11, 9, 9, 9, 9], slow)).toBe("death");
    expect(recentCross([9, 9, 9, 10, 11, 11, 11, 11, 11], slow)).toBeNull();
  });

  it("is not told when it is older or there is none", () => {
    expect(recentCross([9, 9, 9, 11, 11, 11, 11, 11, 11], slow)).toBeNull();
    expect(recentCross(Array(9).fill(11), slow)).toBeNull();
    expect(recentCross([null, null, 11], [null, null, 10])).toBeNull();
  });
});
