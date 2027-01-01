import { afterEach, expect, it, vi } from "vitest";
import { fetchImf, fetchPublicSeries } from "@/lib/data/publicSeries";

afterEach(() => vi.unstubAllGlobals());

it("drops the year a statistic was last updated in, because it is not over there", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (String(url).includes("metadata")
    ? Response.json({ columns: { deaths: { lastUpdated: "2026-11-02" } } })
    : new Response("entity,code,year,deaths\nWorld,OWID_WRL,2024,200\nWorld,OWID_WRL,2025,210\nWorld,OWID_WRL,2026,108\n"))));
  const spec = { provider: "owid", slug: "deaths-in-conflicts", column: "deaths", entity: "World", label: "World", unit: "deaths", frequency: "A", geography: "World" };
  expect(await fetchPublicSeries(spec as unknown as Parameters<typeof fetchPublicSeries>[0])).toEqual([["2024-01-01", 200], ["2025-01-01", 210]]);
});

it("drops the forecasts of the IMF", async () => {
  const head = "COUNTRY,TIME_PERIOD,OBS_VALUE,LATEST_ACTUAL_ANNUAL_DATA,PUBLICATION_DATE\n";
  const file = (latest: string) => `${head}X,2024,120,${latest},2026-10-13T02:00:00Z\nX,2025,124,${latest},2026-10-13T02:00:00Z\nX,2026,127,${latest},2026-10-13T02:00:00Z\nX,2027,130,${latest},2026-10-13T02:00:00Z\n`;
  vi.stubGlobal("fetch", vi.fn(async () => new Response(file("2025"))));
  expect((await fetchImf("USA", "GGXWDG_NGDP")).at(-1)).toEqual(["2025-01-01", 124]);
  vi.stubGlobal("fetch", vi.fn(async () => new Response(file(""))));
  expect((await fetchImf("G110", "GGXWDG_NGDP")).at(-1)).toEqual(["2025-01-01", 124]);
});
