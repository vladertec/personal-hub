import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchText } from "@/lib/data/http";

afterEach(() => vi.unstubAllGlobals());

describe("a request to a publisher", () => {
  it("says why the connection failed", async () => {
    const reset = Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed", { cause: reset }))));
    await expect(fetchText("https://example.org/data.csv", {}, 1_000)).rejects.toThrow("example.org: ECONNRESET");
  });
});
