import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BROWSER_ORIGINS, isBrowserProvider } from "@/lib/data/access";

describe("requests the browser sends itself", () => {
  it("go only to the publishers the security policy names", () => {
    const source = readFileSync("src/lib/data/publicSeries.ts", "utf8");
    const used = new Set([...source.matchAll(/`(https:\/\/[^/$`]+)/g)].map((m) => m[1]));
    expect([...used].sort()).toEqual([...BROWSER_ORIGINS].sort());
  });
  it("are not made for a publisher that needs the server", () => {
    expect(isBrowserProvider("fred")).toBe(false);
    expect(isBrowserProvider("yahoo")).toBe(false);
  });
});
