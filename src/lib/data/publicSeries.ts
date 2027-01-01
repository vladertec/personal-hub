import type { Observation } from "@/lib/types";
import type { ProviderSpec } from "@/lib/server/providers/specs";
import { isBrowserProvider } from "./access";
import { fetchJson, fetchText, parseCsv } from "./http";

/** Normalises '2026-Q2', '2026-09', '2026' and '2026-09-14' to an ISO date. */
export function toIsoDate(period: string): string {
  const q = period.match(/^(\d{4})-?Q(\d)$/);
  if (q) return `${q[1]}-${String((Number(q[2]) - 1) * 3 + 1).padStart(2, "0")}-01`;
  if (/^\d{4}$/.test(period)) return `${period}-01-01`;
  if (/^\d{4}-\d{2}$/.test(period)) return `${period}-01`;
  return period.slice(0, 10);
}

export function rowsToObservations(rows: Record<string, string>[], timeCol = "TIME_PERIOD", valueCol = "OBS_VALUE") {
  const out: Observation[] = [];
  for (const r of rows) {
    const v = Number(r[valueCol]);
    if (r[valueCol] === "" || r[valueCol] === "NaN" || !Number.isFinite(v)) continue;
    out.push([toIsoDate(r[timeCol]), v]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}

type WbRow = { date: string; value: number | null; countryiso3code: string };

/** All dashboard areas in one request, so a six-region comparison is a single download. */
export async function fetchWorldBankTable(indicator: string, countries = "WLD;USA;CHN;EUU;SWE;UKR"): Promise<Record<string, Observation[]>> {
  const json = await fetchJson<[{ message?: { value: string }[] }, WbRow[] | null]>(
    `https://api.worldbank.org/v2/country/${countries}/indicator/${indicator}?format=json&per_page=1000`,
    {},
    15_000,
  );
  if (json[0]?.message) throw new Error(`World Bank: ${json[0].message[0]?.value ?? "request rejected"}`);
  const table: Record<string, Observation[]> = {};
  for (const row of json[1] ?? []) {
    if (row.value !== null) (table[row.countryiso3code] ??= []).push([`${row.date}-01-01`, row.value]);
  }
  for (const rows of Object.values(table)) rows.sort((a, b) => a[0].localeCompare(b[0]));
  return table;
}

export async function fetchWorldBank(country: string, indicator: string): Promise<Observation[]> {
  return (await fetchWorldBankTable(indicator, country))[country] ?? [];
}

export async function fetchEcb(flow: string, key: string): Promise<Observation[]> {
  const text = await fetchText(`https://data-api.ecb.europa.eu/service/data/${flow}/${key}?format=csvdata`);
  return rowsToObservations(parseCsv(text));
}

/**
 * IMF World Economic Outlook. It runs years ahead, so only what has happened stays: up to the last
 * year of real data of a country, and for groups of countries the years before the report came out.
 */
export async function fetchImf(country: string, indicator: string): Promise<Observation[]> {
  const text = await fetchText(`https://api.imf.org/external/sdmx/2.1/data/IMF.RES,WEO/${country}.${indicator}.A`, {
    headers: { Accept: "application/vnd.sdmx.data+csv;version=1.0.0" },
  });
  const real = parseCsv(text).filter((r) => {
    const until = Number(r.LATEST_ACTUAL_ANNUAL_DATA) || Number(r.PUBLICATION_DATE?.slice(0, 4)) - 1;
    return Number(r.TIME_PERIOD) <= until;
  });
  return rowsToObservations(real);
}

interface JsonStat {
  id: string[];
  size: number[];
  value: Record<string, number>;
  dimension: Record<string, { category: { index: Record<string, number> } }>;
}

/** Eurostat dissemination API (JSON-stat 2.0). All non-time dimensions must be fixed to one value. */
export async function fetchEurostat(dataset: string, params: Record<string, string>): Promise<Observation[]> {
  const qs = new URLSearchParams(params).toString();
  const json = await fetchJson<JsonStat>(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${dataset}?${qs}`);
  const extra = json.id.filter((d, i) => d !== "time" && json.size[i] !== 1);
  if (extra.length) throw new Error(`Eurostat ${dataset}: unfixed dimensions ${extra.join(",")}`);

  const out: Observation[] = [];
  for (const [period, idx] of Object.entries(json.dimension.time.category.index)) {
    const v = json.value[String(idx)];
    if (typeof v === "number") out.push([toIsoDate(period), v]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}

/** Our World in Data grapher CSV. The year in which the data was last updated is not complete in it, so it is dropped. */
export async function fetchOwid(spec: Extract<ProviderSpec, { provider: "owid" }>): Promise<Observation[]> {
  const file = (kind: string) => `https://ourworldindata.org/grapher/${spec.slug}.${kind}?v=1&csvType=full&useColumnShortNames=true`;
  const [text, about] = await Promise.all([
    fetchText(file("csv"), {}, 15_000),
    fetchJson<{ columns: Record<string, { lastUpdated?: string }> }>(file("metadata.json"), {}, 15_000),
  ]);
  const updated = Number(about.columns[spec.column]?.lastUpdated?.slice(0, 4));
  if (!updated) throw new Error(`Our World in Data ${spec.slug}: no date of the last update`);
  return parseCsv(text)
    .filter((r) => (r.entity === spec.entity || r.code === spec.entity) && Number(r.year) < updated && r[spec.column] !== undefined && r[spec.column] !== "")
    .map((r): Observation => [`${r.year}-01-01`, Number(r[spec.column])])
    .sort((a, b) => a[0].localeCompare(b[0]));
}

/** Official API call. Throws for providers that must go through the Next.js route. */
export async function fetchPublicSeries(spec: ProviderSpec): Promise<Observation[]> {
  switch (spec.provider) {
    case "worldbank":
      return fetchWorldBank(spec.country, spec.indicator);
    case "eurostat":
      return fetchEurostat(spec.dataset, spec.params);
    case "ecb":
      return fetchEcb(spec.flow, spec.key);
    case "imf":
      return fetchImf(spec.country, spec.indicator);
    case "owid":
      return fetchOwid(spec);
    default:
      if (!isBrowserProvider(spec.provider)) throw new Error(`${spec.provider} is fetched on the server`);
      throw new Error(`No browser fetch for ${spec.provider}`);
  }
}
