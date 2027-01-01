import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchFred } from "@/lib/server/providers/simple";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const answerWith = (body: string, status = 200) => {
  const ask = vi.fn(async (url: string) => new Response(url ? body : "", { status }));
  vi.stubGlobal("fetch", ask);
  return ask;
};

describe("FRED", () => {
  it("is read from the public download without a key", async () => {
    vi.stubEnv("FRED_API_KEY", "");
    const ask = answerWith("observation_date,UNRATE\n2026-10-01,4.1\n2026-11-01,\n2026-12-01,4.0\n");
    expect(await fetchFred("UNRATE")).toEqual([["2026-10-01", 4.1], ["2026-12-01", 4]]);
    expect(ask.mock.calls[0][0]).toContain("fredgraph.csv?id=UNRATE");
  });
  it("is not waited for again after it stayed silent", async () => {
    vi.stubEnv("FRED_API_KEY", "");
    vi.resetModules();
    const { fetchFred: fresh } = await import("@/lib/server/providers/simple");
    const ask = vi.fn(async () => Promise.reject(new DOMException("The operation was aborted due to timeout", "TimeoutError")));
    vi.stubGlobal("fetch", ask);
    await expect(fresh("UNRATE")).rejects.toThrow("timeout");
    const calls = ask.mock.calls.length;
    await expect(fresh("DGS10")).rejects.toThrow("fred.stlouisfed.org does not answer");
    expect(ask).toHaveBeenCalledTimes(calls);
  });
  it("is asked once by a hosting platform, and the shared cache passes the result on", async () => {
    vi.stubEnv("FRED_API_KEY", "");
    vi.stubEnv("VERCEL", "1");
    vi.resetModules();
    const shared = vi.fn((ask: () => Promise<boolean>) => ask);
    vi.doMock("next/cache", () => ({ unstable_cache: shared }));
    const { fredAnswers } = await import("@/lib/server/providers/simple");
    const ask = answerWith("", 403);
    expect(await Promise.all([fredAnswers(), fredAnswers()])).toEqual([false, false]);
    expect(await fredAnswers()).toBe(false);
    expect(ask).toHaveBeenCalledTimes(1);
    vi.stubEnv("FRED_API_KEY", "abc");
    expect(await fredAnswers()).toBe(true);
    vi.doUnmock("next/cache");
  });
  it("is read from the official API with a key", async () => {
    vi.stubEnv("FRED_API_KEY", "abc");
    const ask = answerWith(JSON.stringify({ observations: [{ date: "2026-10-01", value: "4.1" }, { date: "2026-11-01", value: "." }] }));
    expect(await fetchFred("UNRATE")).toEqual([["2026-10-01", 4.1]]);
    expect(ask.mock.calls[0][0]).toContain("https://api.stlouisfed.org/fred/series/observations?series_id=UNRATE");
  });
  it("never shows the key in an error", async () => {
    vi.stubEnv("FRED_API_KEY", "very-secret");
    answerWith("{}", 400);
    await expect(fetchFred("UNRATE")).rejects.toThrow(/^HTTP 400 from api\.stlouisfed\.org$/);
  });
});
