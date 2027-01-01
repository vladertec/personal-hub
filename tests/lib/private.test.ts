import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchDashboard } from "@/lib/data/load";
import { refusal } from "@/lib/server/cron";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const call = (authorization?: string) => refusal(new NextRequest("http://localhost/api/cron/series", { headers: authorization ? { authorization } : {} }));

describe("scheduled routes", () => {
  it("answer only to the platform once a secret is set", () => {
    vi.stubEnv("CRON_SECRET", "a-long-random-text");
    expect(call("Bearer a-long-random-text")).toBeNull();
    expect(call("Bearer a-long-random-tex_")?.status).toBe(401);
    expect(call("Bearer")?.status).toBe(401);
    expect(call()?.status).toBe(401);
  });
  it("stay shut on a deployment without a secret", () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("VERCEL", "1");
    expect(call()?.status).toBe(401);
    vi.stubEnv("VERCEL", "");
    expect(call()).toBeNull();
  });
});

describe("the page and the server", () => {
  const answer = (status: number, body: unknown = {}, headers = {}) => new Response(JSON.stringify(body), { status, headers });
  const stub = (...answers: (Response | Error)[]) => {
    const ask = vi.fn(async () => {
      const next = answers.length > 1 ? answers.shift()! : answers[0];
      if (next instanceof Error) throw next;
      return next.clone();
    });
    const replace = vi.fn();
    vi.stubGlobal("fetch", ask);
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("window", { location: { replace, pathname: "/sweden/pay", search: "?a=1" } });
    vi.useFakeTimers();
    return { ask, replace };
  };
  afterEach(() => vi.useRealTimers());

  it("goes to the login when the session has ended, and comes back to the same page", async () => {
    const { replace } = stub(answer(401));
    void fetchDashboard("/api/pulse");
    await vi.runAllTimersAsync();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/login?next=%2Fsweden%2Fpay%3Fa%3D1");
  });

  it("tries three times when the connection or the server fails for a moment", async () => {
    const { ask } = stub(new TypeError("Failed to fetch"), answer(503), answer(200, { ok: 1 }));
    const loaded = fetchDashboard("/api/pulse");
    await vi.runAllTimersAsync();
    expect(await loaded).toEqual({ ok: 1 });
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it("does not repeat a question that was wrong, one that has to wait long, or one without a connection", async () => {
    for (const [first, calls] of [[answer(400, { error: "Invalid period" }), 1], [answer(429, {}, { "retry-after": "60" }), 1]] as const) {
      const { ask } = stub(first);
      const loaded = fetchDashboard("/api/pulse").catch((e: Error) => e);
      await vi.runAllTimersAsync();
      expect(await loaded).toBeInstanceOf(Error);
      expect(ask).toHaveBeenCalledTimes(calls);
    }
    const { ask } = stub(new TypeError("Failed to fetch"));
    vi.stubGlobal("navigator", { onLine: false });
    await expect(fetchDashboard("/api/pulse")).rejects.toThrow("Failed to fetch");
    expect(ask).toHaveBeenCalledTimes(1);
  });
});
