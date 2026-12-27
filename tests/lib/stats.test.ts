import { describe, expect, it } from "vitest";
import { median, percentileRank, SortedWindow } from "@/lib/stats";

describe("statistics", () => {
  it("finds the middle", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
  it("counts ties half in a rank", () => {
    expect(percentileRank([1, 2, 3, 4], 5)).toBe(100);
    expect(percentileRank([1, 2, 3, 4], 0)).toBe(0);
    expect(percentileRank([1, 2, 2, 3], 2)).toBe(50);
  });
  it("keeps a window in order while values come and go", () => {
    const w = new SortedWindow();
    [3, 1, 2, 2].forEach((x) => w.add(x));
    w.remove(2);
    expect(w.sorted).toEqual([1, 2, 3]);
    w.remove(9);
    expect(w.sorted).toEqual([1, 2, 3]);
  });
});
