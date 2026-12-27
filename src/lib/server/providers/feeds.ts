import "server-only";
import * as XLSX from "xlsx";
import { toIsoDate } from "@/lib/data/publicSeries";
import type { Observation } from "@/lib/types";
import { fetchBytes, fetchJson, fetchText, parseCsv } from "../http";
import { serialToIso } from "./indices";
import { fetchScb, scbLine } from "./scb";

type Table = Record<string, Observation[]>;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// --- IMF PortWatch -------------------------------------------------------------------------------

const PORTWATCH = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services";

interface ArcGisPage {
  error?: { message?: string };
  exceededTransferLimit?: boolean;
  features?: { attributes: Record<string, string | number | null> }[];
}

async function arcgisPage(layer: string, where: string, field: string, offset: number, count: number): Promise<ArcGisPage> {
  const query = new URLSearchParams({
    where,
    outFields: `date,${field}`,
    orderByFields: "date ASC",
    resultOffset: String(offset),
    resultRecordCount: String(count),
    returnGeometry: "false",
    f: "json",
  });
  const page = await fetchJson<ArcGisPage>(`${PORTWATCH}/${layer}/FeatureServer/0/query?${query}`, {}, 25_000);
  if (page.error) throw new Error(`PortWatch: ${page.error.message ?? "query failed"}`);
  return page;
}

function arcgisRows(pages: ArcGisPage[], field: string): Observation[] {
  const out: Observation[] = [];
  for (const { attributes } of pages.flatMap((p) => p.features ?? [])) {
    const date = attributes.date;
    const value = attributes[field];
    if (typeof value !== "number" || date == null) continue;
    out.push([typeof date === "number" ? new Date(date).toISOString().slice(0, 10) : String(date).slice(0, 10), value]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/** Daily ship transits through one chokepoint, estimated by the IMF and Oxford from AIS signals. */
export async function fetchChokepoint(id: string): Promise<Observation[]> {
  if (!/^chokepoint\d+$/.test(id)) throw new Error("Unknown chokepoint");
  return arcgisRows([await arcgisPage("Daily_Chokepoints_Data", `portid='${id}'`, "n_total", 0, 10_000)], "n_total");
}

// --- CPB World Trade Monitor ---------------------------------------------------------------------

const CPB = "https://www.cpb.nl";

/** Volume of goods trade of the world and its regions, 2021 = 100. The file gets a new name every month, so its page is read first. */
export async function fetchCpbTrade(): Promise<Table> {
  const page = await fetchText(`${CPB}/en/worldtrademonitor/latest`, {}, 15_000);
  const link = page.match(/href="(\/system\/files\/cpbmedia\/[^"]*world-trade-monitor[^"]*\.xlsx)"/i)?.[1];
  if (!link) throw new Error("CPB: no workbook on the page");
  const book = XLSX.read(Buffer.from(await fetchBytes(`${CPB}${link}`, {}, 20_000)));
  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(book.Sheets.trade_out, { header: 1, raw: true });
  const head = rows.find((row) => row.some((cell) => /^\d{4}m\d{2}$/.test(String(cell))));
  if (!head) throw new Error("CPB: unknown layout");
  const months = head.flatMap((cell, i) => (/^\d{4}m\d{2}$/.test(String(cell)) ? [{ i, date: `${String(cell).slice(0, 4)}-${String(cell).slice(5)}-01` }] : []));
  const table: Table = {};
  for (const row of rows) {
    // Codes such as "tgz_w1_qnmi_sn": what is measured, whose, volume, seasonally adjusted. The first block holds the volumes.
    const code = String(row[1] ?? "");
    if (!/^[tmx]gz_\w+_qnmi_sn$/.test(code) || table[code]) continue;
    table[code] = months.flatMap(({ i, date }): Observation[] => (typeof row[i] === "number" ? [[date, Number((row[i] as number).toFixed(2))]] : []));
  }
  return table;
}

// --- World Bank commodity prices -----------------------------------------------------------------

const WORLD_BANK_PRICES = "https://www.worldbank.org/en/research/commodity-markets";

/** Monthly averages since 1960, new in the first days of every month. The address of the workbook changes, so its page is read first. */
export async function fetchPinkSheet(): Promise<Table> {
  const page = await fetchText(WORLD_BANK_PRICES, {}, 15_000);
  const link = page.match(/https:\/\/thedocs\.worldbank\.org\/[^"]*CMO-Historical-Data-Monthly\.xlsx/)?.[0];
  if (!link) throw new Error("World Bank: no price workbook on the page");
  const book = XLSX.read(Buffer.from(await fetchBytes(link, {}, 20_000)));
  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(book.Sheets["Monthly Prices"], { header: 1, raw: true });
  const months = rows.filter((row) => /^\d{4}M\d{2}$/.test(String(row[0])));
  const head = rows.find((row) => row.some((cell) => String(cell).startsWith("Copper")));
  if (!head || months.length === 0) throw new Error("World Bank: unknown layout");
  return Object.fromEntries(
    head.flatMap((name, i) => (i === 0 || !name ? [] : [[
      String(name).replace(/[\s*]+$/, ""),
      // A month without a price holds dots.
      months.flatMap((row): Observation[] => (typeof row[i] === "number" ? [[`${String(row[0]).replace("M", "-")}-01`, row[i] as number]] : [])),
    ]])),
  );
}

// --- New York Fed --------------------------------------------------------------------------------

/** Global Supply Chain Pressure Index. The .xlsx link serves an old-format workbook with text dates. */
export async function fetchGscpi(): Promise<Observation[]> {
  const bytes = await fetchBytes("https://www.newyorkfed.org/medialibrary/research/interactives/gscpi/downloads/gscpi_data.xlsx", {}, 15_000);
  const book = XLSX.read(Buffer.from(bytes));
  const name = book.SheetNames.find((n) => /monthly data/i.test(n));
  if (!name) throw new Error("GSCPI: the monthly sheet is missing");
  const out: Observation[] = [];
  for (const row of XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], { header: 1, raw: true })) {
    const [when, value] = row;
    if (typeof value !== "number") continue;
    if (typeof when === "number") out.push([`${serialToIso(when).slice(0, 7)}-01`, Number(value.toFixed(3))]);
    const text = typeof when === "string" ? when.match(/^\d{1,2}-([A-Za-z]{3})-(\d{4})$/) : null;
    const month = text ? MONTHS.indexOf(text[1].toLowerCase()) : -1;
    if (text && month >= 0) out.push([`${text[2]}-${String(month + 1).padStart(2, "0")}-01`, Number(value.toFixed(3))]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

// --- FAO -----------------------------------------------------------------------------------------

/** FAO Food Price Index and its five groups, 2014-2016 = 100. Two title lines come before the header. */
export async function fetchFaoTable(): Promise<Table> {
  const text = await fetchText("https://www.fao.org/media/docs/worldfoodsituationlibraries/wfs-library/food_price_indices_data.csv", {}, 15_000);
  const start = text.search(/^"?Date"?,/m);
  if (start < 0) throw new Error("FAO: the file layout changed");
  const table: Table = {};
  for (const row of parseCsv(text.slice(start))) {
    const date = row.Date?.trim();
    if (!/^\d{4}-\d{2}/.test(date ?? "")) continue;
    for (const [column, raw] of Object.entries(row)) {
      if (column === "Date" || column.trim() === "" || raw.trim() === "") continue;
      const value = Number(raw);
      if (Number.isFinite(value)) (table[column.trim()] ??= []).push([`${date.slice(0, 7)}-01`, value]);
    }
  }
  return table;
}

// --- Statistics Sweden ---------------------------------------------------------------------------

/** Job openings in the Swedish business sector. "Unadvertised" is the total minus the advertised. */
export async function fetchScbVacancies(): Promise<Table> {
  const table = await fetchScb("TAB6403", { LedJobbTyp: "LJtot,LJannons", Sni2007naringgrupp: "A-S", ContentsCode: "000007MY", Tid: "*" });
  const total = scbLine(table, { LedJobbTyp: "LJtot" });
  const advertised = scbLine(table, { LedJobbTyp: "LJannons" });
  const byDate = new Map(advertised);
  return {
    total,
    advertised,
    unadvertised: total.flatMap(([date, value]): Observation[] => (byDate.has(date) ? [[date, value - byDate.get(date)!]] : [])),
  };
}

// --- DefiLlama -----------------------------------------------------------------------------------

export async function fetchDefiLlama(dataset: "stablecoins" | "tvl"): Promise<Observation[]> {
  if (dataset === "tvl") {
    const rows = await fetchJson<{ date: number; tvl: number }[]>("https://api.llama.fi/v2/historicalChainTvl", {}, 15_000);
    return rows.map((r): Observation => [new Date(r.date * 1000).toISOString().slice(0, 10), Math.round(r.tvl) / 1e9]);
  }
  const rows = await fetchJson<{ date: string; totalCirculatingUSD: Record<string, number> }[]>("https://stablecoins.llama.fi/stablecoincharts/all", {}, 15_000);
  return rows.map((r): Observation => {
    const usd = Object.values(r.totalCirculatingUSD ?? {}).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0);
    return [new Date(Number(r.date) * 1000).toISOString().slice(0, 10), Number((usd / 1e9).toFixed(3))];
  });
}

// --- DBnomics ------------------------------------------------------------------------------------

/** Mirror of official statistics. Only used when the publisher's own API fails. */
export async function fetchDbnomics(path: string): Promise<Observation[]> {
  const json = await fetchJson<{ series?: { docs?: { period: string[]; value: (number | string | null)[] }[] } }>(
    `https://api.db.nomics.world/v22/series/${path}?observations=1`,
    {},
    15_000,
  );
  const doc = json.series?.docs?.[0];
  if (!doc) throw new Error("DBnomics: series not found");
  return doc.period.flatMap((period, i): Observation[] => {
    const value = doc.value[i];
    return typeof value === "number" ? [[toIsoDate(period), value]] : [];
  });
}

// --- Geopolitical Risk, daily --------------------------------------------------------------------

/** Daily GPR with its threats and acts parts. The monthly file covers the years before 2005. */
export async function fetchGprDaily(): Promise<Table> {
  const bytes = await fetchBytes("https://www.matteoiacoviello.com/gpr_files/data_gpr_daily_recent.xls", {}, 20_000);
  const book = XLSX.read(Buffer.from(bytes));
  const table: Table = {};
  for (const row of XLSX.utils.sheet_to_json<Record<string, number>>(book.Sheets[book.SheetNames[0]])) {
    const day = String(row.DAY ?? "");
    if (!/^\d{8}$/.test(day) || day < "20050101") continue;
    const date = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}`;
    for (const column of ["GPRD", "GPRD_THREAT", "GPRD_ACT"]) {
      if (typeof row[column] === "number") (table[column] ??= []).push([date, Number(row[column].toFixed(2))]);
    }
  }
  return table;
}
