import { beforeEach, describe, expect, it, vi } from "vitest";

/** The platform's cache, which outlives an instance. Its clock is left out. */
const platform = new Map<string, unknown>();
vi.mock("next/cache", () => ({
  revalidateTag: () => undefined,
  unstable_cache: (ask: () => Promise<unknown>, key: string[]) => async () => {
    const id = key.join("|");
    if (!platform.has(id)) platform.set(id, await ask());
    return platform.get(id);
  },
}));
vi.mock("node:fs/promises", () => ({ mkdir: vi.fn(), readdir: async () => [], readFile: () => Promise.reject(new Error("none")), stat: vi.fn(), unlink: vi.fn(), writeFile: vi.fn() }));

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** An instance of the server that has just started. */
async function instance() {
  vi.resetModules();
  const { cached } = await import("@/lib/server/cache");
  return (version: string, answer: string, ms = 0) => cached(`answer:${version}`, 60_000, async () => (await wait(ms), answer), { shared: true, swrMs: 600_000, heirOf: "answer" });
}

describe("the first answer of a new version", () => {
  beforeEach(() => platform.clear());

  it("is the last one of the version before, and the own one follows", async () => {
    await (await instance())("one", "old");
    const load = await instance();
    const started = Date.now();
    expect(await load("two", "new", 1_200)).toMatchObject({ data: "old", stale: true });
    expect(Date.now() - started).toBeLessThan(1_000);
    await wait(900);
    expect(await load("two", "never asked")).toMatchObject({ data: "new", stale: false });
    expect(await (await instance())("two", "never asked")).toMatchObject({ data: "new", stale: false });
  });

  it("is its own when that is quick, or when there was none before", async () => {
    expect(await (await instance())("one", "first", 900)).toMatchObject({ data: "first", stale: false });
    expect(await (await instance())("two", "quick", 50)).toMatchObject({ data: "quick", stale: false });
  });
});
