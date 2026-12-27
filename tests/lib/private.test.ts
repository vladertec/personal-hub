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

describe("a session that ended while the page was open", () => {
  it("reloads the page, which leads to the sign-in", async () => {
    const reload = vi.fn();
    vi.stubGlobal("window", { location: { reload } });
    vi.stubGlobal("fetch", vi.fn(async () => ({ type: "opaqueredirect", status: 0, ok: false })));
    void fetchDashboard("/api/pulse");
    await new Promise((done) => setTimeout(done));
    expect(reload).toHaveBeenCalledOnce();
  });
});
