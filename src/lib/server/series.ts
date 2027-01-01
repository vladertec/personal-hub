import "server-only";
import { isBrowserProvider } from "@/lib/data/access";
import { cappedWeights, equalWeights, rebalancedBasket } from "@/lib/data/basket";
import { salesGrowth, type SalesFile } from "@/lib/data/luxury";
import { marketMood } from "@/lib/data/mood";
import { soundObservations, soundTable } from "@/lib/data/check";
import { backupsOf } from "@/lib/data/origins";
import { applyTransform, presentSeries, rawKey } from "@/lib/data/present";
import { fetchPublicSeries, fetchWorldBankTable } from "@/lib/data/publicSeries";
import { DATA_VERSION } from "@/lib/dataVersion";
import { refreshMs } from "@/lib/freshness";
import salesFile from "@/data/luxury-sales.json";
import type { Frequency, Observation, SeriesResult } from "@/lib/types";
import { loadDaily } from "@/workspaces/crypto-intelligence/services/daily";
import { AI_INDEX, AI_INDEX_FROM, rateOf, shareCount, type AiRegion } from "@/workspaces/world-statistics/config/aiIndex";
import { LUXURY_SHARES } from "@/workspaces/world-statistics/config/luxury";
import { fetchItAds } from "@/workspaces/sweden/services/jobtech";
import { cached, HOUR, type Cached, type CacheOptions } from "./cache";
import { fetchBisTable } from "./providers/bis";
import { fetchEmberEv, fetchEmberPower } from "./providers/ember";
import {
  fetchChokepoint,
  fetchCpbTrade,
  fetchDbnomics,
  fetchDefiLlama,
  fetchFaoTable,
  fetchGprDaily,
  fetchGscpi,
  fetchPinkSheet,
  fetchScbVacancies,
} from "./providers/feeds";
import { fetchAiCapability, fetchNewsMood, fetchRecessionOdds, fetchTpu } from "./providers/indices";
import { brandInterest, fetchBagPrices, viewsOf } from "./providers/luxury";
import { fetchBls, fetchTreasury, ORIGIN_FILES, ORIGIN_TABLES } from "./providers/origins";
import { fetchOecdTable } from "./providers/sdmx";
import { fetchItNotices, fetchJobless } from "./providers/sweden";
import { fetchFred, fetchGprTable, fredAnswers } from "./providers/simple";
import type { ProviderSpec, SeriesSpec } from "./providers/specs";
import { fetchYahooHistory, mapLimit } from "./providers/yahoo";
import { readSnapshot } from "./snapshots";

type Table = Record<string, Observation[]>;

const DAY = 24 * HOUR;
const MINUTE = HOUR / 60;

/**
 * One download per key: memory and disk for this instance, then the hosting
 * platform's shared cache, then the publisher. An expired copy is still shown at
 * once while a new one loads, because the observation date stands beside it.
 */
function remember<T>(key: string, ttlMs: number, fetcher: () => Promise<T>, minAgeMs = 10 * MINUTE, check?: CacheOptions<T>["check"]): Promise<Cached<T>> {
  const id = `${DATA_VERSION}:${key}`;
  return cached(id, ttlMs, fetcher, { minAgeMs, failMs: 2 * MINUTE, swrMs: ttlMs * 6, shared: true, check });
}

const series = (key: string, ttlMs: number, fetcher: () => Promise<Observation[]>, minAgeMs?: number) => remember(key, ttlMs, fetcher, minAgeMs, soundObservations);

/** Publishers that ship one file for many series: download it once, then read a column. */
async function column(key: string, ttlMs: number, fetcher: () => Promise<Table>, name: string, minAgeMs?: number): Promise<Cached<Observation[]>> {
  const table = await remember(`table:${key}`, ttlMs, fetcher, minAgeMs, soundTable);
  const rows = table.data[name];
  if (!rows?.length) throw new Error(`${key}: no series ${name}`);
  return { ...table, data: rows };
}

/** The five inputs keep their own caches, so this only adds arithmetic. */
async function loadMood(part: Extract<ProviderSpec, { provider: "market_mood" }>["part"]): Promise<Cached<Observation[]>> {
  const [shares, vix, spread, gold, chips] = await Promise.all([
    loadRaw({ provider: "yahoo", symbol: "^GSPC" }, "D"),
    loadRaw({ provider: "fred", id: "VIXCLS" }, "D"),
    loadRaw({ provider: "fred", id: "BAA10Y" }, "D"),
    loadRaw({ provider: "yahoo", symbol: "GC=F" }, "D"),
    loadRaw({ provider: "yahoo", symbol: "^SOX" }, "D"),
  ]);
  const inputs = [shares, vix, spread, gold, chips];
  const { mood, parts } = marketMood({ shares: shares.data, vix: vix.data, spread: spread.data, gold: gold.data, chips: chips.data });
  return { ...shares, data: part === "mood" ? mood : parts[part], savedAt: Math.min(...inputs.map((x) => x.savedAt)), stale: inputs.some((x) => x.stale) };
}

/** Most of the ten companies are listed from here on. The others join when they are. */
const BASKET_FROM = "2003-02-03";
const CALLS_AT_ONCE = 6;

/**
 * Daily prices of a list of shares and the exchange rates they need. One missing
 * company stops the calculation, because the others alone would be a different line.
 * The caller then shows its last complete result.
 */
async function loadShares(list: { symbol: string; rate?: string }[]) {
  const symbols = [...new Set(list.flatMap((x) => (x.rate ? [x.symbol, x.rate] : [x.symbol])))];
  const loaded = new Map(await mapLimit(symbols, CALLS_AT_ONCE, async (symbol) => [symbol, (await loadRaw({ provider: "yahoo", symbol }, "D")).data] as const));
  return list.map(({ symbol, rate }) => ({ prices: loaded.get(symbol)!, rate: rate ? loaded.get(rate) : undefined }));
}

const luxuryBasket = async () => rebalancedBasket(await loadShares(LUXURY_SHARES), BASKET_FROM, equalWeights);

async function aiIndex(region: AiRegion): Promise<Observation[]> {
  const { symbols, cap } = AI_INDEX[region];
  const shares = await loadShares(symbols.map((symbol) => ({ symbol, rate: rateOf(symbol) })));
  // A company's size on a day is its price in dollars times today's number of shares.
  const counts = symbols.map((symbol) => shareCount(symbol) ?? 0);
  return rebalancedBasket(shares, AI_INDEX_FROM, (prices) => cappedWeights(prices.map((p, i) => (p ?? 0) * counts[i]), cap));
}

/** "2026-10-31" -> "2026-10-01", and the first month of the quarter for quarterly data. */
function monthOf(date: string, freq: Frequency): string {
  const month = Number(date.slice(5, 7));
  return `${date.slice(0, 5)}${String(freq === "Q" ? month - ((month - 1) % 3) : month).padStart(2, "0")}-01`;
}

function loadRaw(spec: ProviderSpec, freq: Frequency): Promise<Cached<Observation[]>> {
  const ttl = refreshMs(freq);
  const single = (fetcher: () => Promise<Observation[]>, every = ttl, minAgeMs?: number) => series(rawKey(spec as SeriesSpec), every, fetcher, minAgeMs);

  switch (spec.provider) {
    case "worldbank":
      return column(`worldbank:${spec.indicator}`, ttl, () => fetchWorldBankTable(spec.indicator), spec.country);
    case "bis":
      return column(`bis:${spec.file}`, DAY, () => fetchBisTable(spec.file), spec.key);
    case "oecd":
      return column(`oecd:${spec.key}`, DAY, () => fetchOecdTable(spec.flow, spec.key), spec.area);
    case "gpr":
      return column("gpr:monthly", 12 * HOUR, fetchGprTable, spec.column);
    case "gpr_daily":
      return column("gpr:daily", 8 * HOUR, fetchGprDaily, spec.column, HOUR);
    case "fao":
      return column("fao:ffpi", DAY, fetchFaoTable, spec.column);
    case "scb_vacancies":
      return column("scb:vacancies", DAY, fetchScbVacancies, spec.measure);
    case "jobtech":
      return column(`jobtech:${spec.area}`, DAY, () => fetchItAds(spec.area), spec.measure, HOUR);
    case "scb_jobless":
      return column("scb:jobless", DAY, fetchJobless, spec.region);
    case "af_notices":
      return single(fetchItNotices, DAY, HOUR);
    case "ember_power":
      // 30 MB behind these two, so a refresh click reuses a copy from the last six hours.
      return column("ember:demand", DAY, fetchEmberPower, spec.area, 6 * HOUR);
    case "ember_ev":
      return column("ember:ev", DAY, fetchEmberEv, `${spec.area}|${spec.metric}`, 6 * HOUR);
    case "fred":
      return fredAnswers().then((answers) => single(() => (answers ? fetchFred(spec.id) : Promise.reject(new Error("fred.stlouisfed.org does not answer")))));
    case "dbnomics":
      return single(async () => {
        const rows = await fetchDbnomics(spec.path);
        return spec.monthStart ? rows.map(([date, v]): Observation => [monthOf(date, freq), v]) : rows;
      });
    case "origin": {
      const table = ORIGIN_TABLES[spec.id];
      if (table) return column(`origin:${table}`, 12 * HOUR, table === "bls" ? fetchBls : fetchTreasury, spec.id, 6 * HOUR);
      return single(ORIGIN_FILES[spec.id], Math.max(ttl, 6 * HOUR), HOUR);
    }
    case "portwatch":
      return single(() => fetchChokepoint(spec.id), 12 * HOUR, HOUR);
    case "nyfed_gscpi":
      return single(fetchGscpi);
    case "tpu":
      return single(fetchTpu);
    case "nyfed_recession":
      return single(fetchRecessionOdds);
    case "sf_news":
      return single(fetchNewsMood, DAY, HOUR);
    case "epoch_ai":
      return column("epoch:eci", DAY, fetchAiCapability, spec.area, HOUR);
    case "market_mood":
      return loadMood(spec.part);
    case "luxury_sales":
      return Promise.resolve({ data: salesGrowth(salesFile as SalesFile, spec.of), savedAt: Date.parse(salesFile.updated), stale: false });
    case "luxury_basket":
      return single(luxuryBasket);
    case "ai_index":
      return single(() => aiIndex(spec.region), ttl, HOUR);
    case "cpb_trade":
      return column("cpb:trade", 12 * HOUR, fetchCpbTrade, spec.code, HOUR);
    case "pink_sheet":
      return column("worldbank:commodities", DAY, fetchPinkSheet, spec.column, HOUR);
    case "bag_prices":
      return single(fetchBagPrices, DAY, 6 * HOUR);
    case "brand_interest":
      return column("wiki:brands", DAY, () => brandInterest(async (path) => (await remember(`wiki:${path}`, 3 * DAY, () => viewsOf(path), DAY)).data), spec.brand, 6 * HOUR);
    case "defillama":
      return single(() => fetchDefiLlama(spec.dataset));
    case "yahoo":
      return single(async () => (await fetchYahooHistory(spec.symbol, "max", "1d")).points);
    case "crypto_daily":
      return loadDaily(spec.asset).then((bars) => ({
        ...bars,
        data: bars.data.flatMap((bar): Observation[] => (bar.price == null ? [] : [[bar.t, bar.price]])),
      }));
    default:
      // Same function the browser uses, so either path returns the same shape.
      if (isBrowserProvider(spec.provider)) return single(() => fetchPublicSeries(spec));
      throw new Error(`No server fetch for ${(spec as ProviderSpec).provider}`);
  }
}

/** Why a series last had to do without its sources, for the log of the nightly job. */
export const troubles = new Map<string, string>();

/**
 * Order of preference: the publisher, an official mirror of the same series, the
 * last copy that loaded, the copy shipped with the build. A different indicator
 * is never substituted, and the response says which of these answered.
 */
export async function resolveSeries(spec: SeriesSpec): Promise<SeriesResult> {
  let backup: SeriesResult | null = null;
  const errors: string[] = [];

  for (const [i, candidate] of [spec as ProviderSpec, ...backupsOf(spec)].entries()) {
    try {
      const raw = await loadRaw(candidate, spec.freq);
      const observations = applyTransform(spec, raw.data);
      if (observations.length === 0) throw new Error("Source returned no observations");
      const result = presentSeries(spec, observations, {
        fetchedAt: new Date(raw.savedAt).toISOString(),
        stale: raw.stale,
        via: i > 0 ? candidate : undefined,
      });
      // A mirror can lag months behind its publisher, so an outdated copy has to compete with the others.
      if (!raw.stale && result.freshness !== "outdated") return result;
      if (!backup || observations.at(-1)![0] > backup.observations.at(-1)![0]) backup = result;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (errors.length > 0) troubles.set(`${spec.label}, ${spec.geography}`, errors.join("; "));
  const empty = presentSeries(spec, [], { fetchedAt: new Date().toISOString(), stale: false, error: errors.join("; ") });
  // With every source answering, an old series is simply one that ended. No copy can be newer.
  if (backup && errors.length === 0 && !backup.stale) return backup;
  const snapshot = await readSnapshot(empty.id);
  if (backup && !(snapshot && snapshot.observations.at(-1)![0] > backup.observations.at(-1)![0])) return backup;
  if (!snapshot) return empty;
  return presentSeries(spec, snapshot.observations, { fetchedAt: snapshot.savedAt, stale: true });
}
