import { afterEach, describe, expect, it, vi } from "vitest";
import { askedPause, fetchText, growingPause } from "@/lib/data/http";

afterEach(() => vi.unstubAllGlobals());

describe("a request to a publisher", () => {
  it("says why the connection failed", async () => {
    const reset = Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed", { cause: reset }))));
    await expect(fetchText("https://example.org/data.csv", {}, 1_000)).rejects.toThrow("example.org: ECONNRESET");
  });

  it("waits longer each time, never exactly as long as another caller, and as long as it is told", () => {
    for (const [attempt, least] of [[0, 250], [1, 750], [2, 2250]]) {
      const pause = growingPause(attempt);
      expect(pause).toBeGreaterThanOrEqual(least);
      expect(pause).toBeLessThanOrEqual(least * 1.5);
    }
    const now = Date.UTC(2027, 0, 1);
    expect([askedPause("5"), askedPause("Fri, 01 Jan 2027 00:00:20 GMT", now), askedPause(null), askedPause("soon"), askedPause("-3")]).toEqual([5000, 20_000, 0, 0, 0]);
  });

  it("asks again after 429 and 500, and gives up at once after 404", async () => {
    const statuses = [429, 500, 200];
    const ask = vi.fn(async () => new Response("a", { status: statuses.shift() }));
    vi.stubGlobal("fetch", ask);
    expect(await fetchText("https://busy.example/data.csv")).toBe("a");
    expect(ask).toHaveBeenCalledTimes(3);
    const gone = vi.fn(async () => new Response("", { status: 404 }));
    vi.stubGlobal("fetch", gone);
    await expect(fetchText("https://gone.example/data.csv")).rejects.toThrow("HTTP 404");
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it("gives up when the answer stops halfway", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new ReadableStream({ start: (stream) => stream.enqueue(new TextEncoder().encode("a,b")) }))));
    await expect(fetchText("https://half.example/data.csv", {}, 100)).rejects.toThrow("half.example: no answer");
  });

  it("asks the OECD no more for ten minutes after one failed request", async () => {
    vi.useFakeTimers();
    const ask = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", ask);
    const settle = async () => { const answer = fetchText("https://sdmx.oecd.org/public/rest/data/x").catch((e: Error) => e.message); await vi.runAllTimersAsync(); return answer; };
    expect(await settle()).toBe("HTTP 500 from sdmx.oecd.org");
    expect(ask).toHaveBeenCalledTimes(3);
    expect(await settle()).toBe("sdmx.oecd.org does not answer");
    expect(ask).toHaveBeenCalledTimes(3);
    vi.setSystemTime(Date.now() + 10 * 60_000);
    ask.mockImplementation(async () => new Response("back"));
    expect(await settle()).toBe("back");
    vi.useRealTimers();
  });

  it("waits as long as a publisher asks for", async () => {
    vi.useFakeTimers();
    const ask = vi.fn(async () => new Response("", { status: 429, headers: { "retry-after": "120" } }));
    vi.stubGlobal("fetch", ask);
    const settle = async () => { const answer = fetchText("https://limited.example/data.csv").catch((e: Error) => e.message); await vi.runAllTimersAsync(); return answer; };
    expect(await settle()).toBe("HTTP 429 from limited.example");
    vi.setSystemTime(Date.now() + 100_000);
    expect(await settle()).toBe("limited.example does not answer");
    expect(ask).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + 30_000);
    ask.mockImplementation(async () => new Response("back"));
    expect(await settle()).toBe("back");
    vi.useRealTimers();
  });

  it("leaves a host alone for a while after five failures in a row, and then asks again", async () => {
    vi.useFakeTimers();
    const ask = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", ask);
    const once = () => fetchText("https://down.example/data.csv", {}, 1_600).catch((e: Error) => e.message);
    const settle = async () => { const answer = once(); await vi.runAllTimersAsync(); return answer; };
    for (let i = 0; i < 5; i++) expect(await settle()).toBe("HTTP 500 from down.example");
    const before = ask.mock.calls.length;
    expect(await settle()).toBe("down.example does not answer");
    expect(ask).toHaveBeenCalledTimes(before);
    vi.setSystemTime(Date.now() + 31_000);
    ask.mockImplementation(async () => new Response("back"));
    expect(await settle()).toBe("back");
    vi.useRealTimers();
  });
});
