import { afterEach, describe, expect, it, vi } from "vitest";
import { backupsOf, ORIGINS } from "@/lib/data/origins";
import { sourceFor } from "@/lib/data/present";
import { allSeries } from "@/lib/data/registry";
import { fetchTreasury, ORIGIN_FILES, ORIGIN_TABLES, readCensus } from "@/lib/server/providers/origins";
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

describe("the files of the other offices", () => {
  afterEach(() => vi.unstubAllGlobals());

  const file = (columns: string, rows: string[]) => [
    "CATEGORIES", "cat_idx,cat_code,cat_desc,cat_indent", '1,MDM,"Durable Goods",0', '2,NXA,"Capital Goods, ex Aircraft",0', "", "",
    "DATA TYPES", "dt_idx,dt_code,dt_desc,dt_unit", '1,VS,"Shipments",MLN$', '2,NO,"New Orders",MLN$', "", "",
    "GEO LEVELS", "geo_idx,geo_code,geo_desc", '1,US,"U.S. Total"', '2,NO,"Northeast"', "", "",
    "TIME PERIODS", "per_idx,per_name", "1,Oct-2026", "2,Nov-2026", "3,Dec-2026", "", "", "NOTES", '"Text"', "", "",
    "DATA", columns, ...rows, "",
  ].join("\r\n");

  it("gives the adjusted U.S. figures of one Census series, with or without margins of error", () => {
    const long = file("per_idx,cat_idx,dt_idx,et_idx,geo_idx,is_adj,val", ["1,2,2,0,1,1,70", "2,2,2,0,1,1,71.5", "2,2,2,0,1,0,99", "2,2,2,1,1,1,0.4", "2,2,2,0,2,1,12", "2,1,2,0,1,1,300", "3,2,2,0,1,1,NA"]);
    expect(readCensus(long, "NXA", "NO")).toEqual([["2026-10-01", 70], ["2026-11-01", 71.5]]);
    expect(readCensus(file("per_idx,cat_idx,dt_idx,geo_idx,is_adj,val", ["2,1,1,1,1,8", "2,1,1,1,0,9"]), "MDM", "VS")).toEqual([["2026-11-01", 8]]);
  });

  it("refuses a Census file with another layout", () => {
    expect(() => readCensus(file("per_idx,cat_idx,dt_idx,geo_idx,is_adj,val", []), "XYZ", "NO")).toThrow("XYZ is missing");
    expect(() => readCensus(file("per_idx,cat_idx,region,val", []), "NXA", "NO")).toThrow("unknown columns");
    expect(() => readCensus("<html></html>", "NXA", "NO")).toThrow("the file layout changed");
  });

  it("leaves out the weeks of jobless claims that are still blank", async () => {
    const week = (day: string, claims: string, continued: string) => `<week>\n<weekEnded>${day}</weekEnded>\n<InitialClaims>\n<NSA>1</NSA>\n<SA>${claims}</SA>\n</InitialClaims>\n<ContinuedClaims>\n<SA>${continued}</SA>\n</ContinuedClaims>\n</week>`;
    vi.stubGlobal("fetch", vi.fn(async () => new Response(week("11/28/2026", "181,000", "1,653,000") + week("12/05/2026", "&#160;", "1,665,000"))));
    expect(await ORIGIN_FILES.ICSA()).toEqual([["2026-11-28", 181_000]]);
  });

  it("takes the oil price from the daily copy when the office refuses", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.includes("eia.gov") ? new Response("", { status: 403 }) : new Response("Date,Price\n2026-12-24,90.11\n2026-12-29,88.09\n"))));
    expect(await ORIGIN_FILES.DCOILBRENTEU()).toEqual([["2026-12-24", 90.11], ["2026-12-29", 88.09]]);
  });

  it("reads the months of an IMF price", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("TIME_PERIOD,OBS_VALUE\n2026-M11,28.425\n2026-M10,28.626\n")));
    expect(await ORIGIN_FILES.PNGASEUUSDM()).toEqual([["2026-10-01", 28.626], ["2026-11-01", 28.425]]);
  });
});
