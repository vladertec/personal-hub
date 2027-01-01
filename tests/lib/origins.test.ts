import { afterEach, describe, expect, it, vi } from "vitest";
import { backupsOf, ORIGINS } from "@/lib/data/origins";
import { sourceFor } from "@/lib/data/present";
import { allSeries } from "@/lib/data/registry";
import { fetchTreasury, ORIGIN_FILES, ORIGIN_TABLES } from "@/lib/server/providers/origins";
import type { SeriesSpec } from "@/lib/server/providers/specs";

const spec = (part: object) => ({ label: "", unit: "%", freq: "D", geography: "", ...part }) as SeriesSpec;

describe("second sources", () => {
  it("has exactly one reader for every named office", () => {
    for (const id of Object.keys(ORIGINS) as (keyof typeof ORIGINS)[]) expect(Number(id in ORIGIN_FILES) + Number(id in ORIGIN_TABLES), id).toBe(1);
  });

  it("only serves series that a page shows, and names where they come from", () => {
    const used = new Set(allSeries().flatMap((e) => (e.spec.provider === "fred" ? [e.spec.id] : [])));
    for (const id of Object.keys(ORIGINS)) expect(used.has(id), id).toBe(true);
    for (const { spec: s } of allSeries()) for (const backup of backupsOf(s)) expect(sourceFor(backup).name.length).toBeGreaterThan(3);
  });

  it("asks for the same series elsewhere", () => {
    expect(backupsOf(spec({ provider: "fred", id: "VIXCLS" }))).toEqual([{ provider: "origin", id: "VIXCLS" }]);
    expect(backupsOf(spec({ provider: "ecb", flow: "FM", key: "D.U2.EUR.4F.KR.DFR.LEV" }))).toEqual([{ provider: "dbnomics", path: "ECB/FM/D.U2.EUR.4F.KR.DFR.LEV" }]);
    expect(backupsOf(spec({ provider: "bis", file: "SPP", key: "Q:SE:R:628" }))).toEqual([{ provider: "fred", id: "QSER628BIS" }]);
    expect(backupsOf(spec({ provider: "bis", file: "CBPOL", key: "M:SE" }))).toEqual([]);
  });
});

describe("the yields of the Treasury", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const answers = (thisYear: number) => vi.fn(async (input: string) => {
    const url = new URL(input);
    if (url.hostname === "api.db.nomics.world") return Response.json({ series: { docs: [{ period: ["2024-12-31"], value: [4] }] } });
    if (url.pathname.includes("/2027/")) return new Response("", { status: thisYear });
    return new Response(url.search.includes("real_yield") ? "Date,10 YR\n12/31/2026,2.1" : "Date,3 Mo,2 Yr,10 Yr\n12/31/2026,3.6,3.5,4.25");
  });

  it("do without the file of a year that has not had a trading day yet", async () => {
    vi.useFakeTimers({ now: Date.UTC(2027, 0, 1, 12), toFake: ["Date"] });
    vi.stubGlobal("fetch", answers(404));
    const table = await fetchTreasury();
    expect(table.DGS10.at(-1)).toEqual(["2026-12-31", 4.25]);
    expect(table.T10Y2Y.at(-1)).toEqual(["2026-12-31", 0.75]);
    expect(table.T10YIE.at(-1)).toEqual(["2026-12-31", 2.15]);
  });

  it("are refused when the file is there and cannot be read", async () => {
    vi.useFakeTimers({ now: Date.UTC(2027, 0, 1, 12), toFake: ["Date"] });
    vi.stubGlobal("fetch", answers(403));
    await expect(fetchTreasury()).rejects.toThrow("HTTP 403");
  });
});
