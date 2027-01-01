import { AsyncLocalStorage } from "node:async_hooks";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** The platform's cache, which outlives an instance. Inside one of its own calculations it does not look anything up. Its clock is left out. */
const platform = new Map<string, unknown>();
const calculating = new AsyncLocalStorage<boolean>();
vi.mock("next/cache", () => ({
  revalidateTag: () => undefined,
  unstable_cache: (ask: () => Promise<unknown>, key: string[]) => async () => {
    const id = key.join("|");
    if (calculating.getStore() || !platform.has(id)) platform.set(id, await calculating.run(true, ask));
    return platform.get(id);
  },
}));
vi.mock("node:fs/promises", () => ({ mkdir: vi.fn(), readdir: async () => [], readFile: () => Promise.reject(new Error("none")), stat: vi.fn(), unlink: vi.fn(), writeFile: vi.fn() }));

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** What runs after the response. A request ends when `respond` is called. */
let later: (() => unknown)[] = [];
vi.mock("next/server", () => ({ after: (work: () => unknown) => void later.push(work) }));
const respond = () => Promise.all(later.splice(0).map((work) => work()));

/** An instance of the server that has just started. */
async function instance() {
  vi.resetModules();
  const { cached } = await import("@/lib/server/cache");
  return (version: string, ask: () => Promise<string>) => cached(`answer:${version}`, 60_000, ask, { shared: true, swrMs: 600_000, heirOf: "answer" });
}
const says = (answer: string) => vi.fn(async () => (await wait(20), answer));

describe("the first answer of a new version", () => {
  beforeEach(() => {
    platform.clear();
    later = [];
  });

  it("is the last one of the version before, and the own one is calculated after the response", async () => {
    await (await instance())("one", says("old"));
    await respond();
    const load = await instance();
    const own = says("new");
    expect(await Promise.all([load("two", own), load("two", own)])).toMatchObject([{ data: "old", stale: true }, { data: "old", stale: true }]);
    await wait(40);
    expect(own).not.toHaveBeenCalled();
    await respond();
    expect(own).toHaveBeenCalledOnce();
    const again = says("never asked");
    expect(await load("two", again)).toMatchObject({ data: "new", stale: false });
    expect(await (await instance())("two", again)).toMatchObject({ data: "new", stale: false });
    expect(again).not.toHaveBeenCalled();
  });

  it("is its own when nothing was left behind", async () => {
    expect(await (await instance())("one", says("first"))).toMatchObject({ data: "first", stale: false });
  });

  it("says that it failed when there is neither", async () => {
    await expect((await instance())("one", () => Promise.reject(new Error("down")))).rejects.toThrow("down");
  });
});
