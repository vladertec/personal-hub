import { afterEach, describe, expect, it, vi } from "vitest";
import { changeQuery } from "@/lib/query";

afterEach(() => vi.unstubAllGlobals());

function at(search: string) {
  const replaceState = vi.fn();
  vi.stubGlobal("window", { location: { pathname: "/world-statistics/markets", search }, history: { replaceState } });
  return () => replaceState.mock.calls[0][2];
}

describe("the filters in the address", () => {
  it("change one by one and leave the others", () => {
    const address = at("?period=1y&region=us");
    changeQuery({ region: "cn" });
    expect(address()).toBe("/world-statistics/markets?period=1y&region=cn");
  });

  it("disappear together with the question mark", () => {
    const address = at("?region=us");
    changeQuery({ region: null });
    expect(address()).toBe("/world-statistics/markets");
  });
});
