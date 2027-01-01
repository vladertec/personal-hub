import "server-only";
import { fetchJson } from "@/lib/server/http";

const UA = { "User-Agent": "personal-hub", Accept: "application/json" };

export function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export interface CgMarket {
  id: string;
  current_price: number | null;
  market_cap: number | null;
  ath: number | null;
  ath_date: string | null;
  ath_change_percentage: number | null;
  price_change_percentage_24h: number | null;
}

export async function fetchCgMarkets(ids: string): Promise<CgMarket[]> {
  const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}`;
  const json = await fetchJson<CgMarket[] | { status?: { error_message?: string } }>(url, { headers: UA });
  if (!Array.isArray(json)) throw new Error(json.status?.error_message ?? "CoinGecko markets unavailable");
  return json;
}

export interface CgChart {
  prices: [number, number][];
}

export async function fetchCgChart(id: string, days: string): Promise<CgChart> {
  const url = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`;
  const json = await fetchJson<CgChart & { error?: { status?: { error_message?: string } } }>(url, { headers: UA });
  if (!json.prices) throw new Error(json.error?.status?.error_message ?? "CoinGecko chart unavailable");
  return json;
}

export interface Kline {
  t: string;
  c: number;
}

function barTime(ms: number, interval: string): string {
  const iso = new Date(ms).toISOString();
  return interval === "1d" ? iso.slice(0, 10) : iso;
}

function parseKline(row: unknown[], interval: string): Kline | null {
  const ts = num(row[0]);
  const close = num(row[4]);
  return ts == null || close == null ? null : { t: barTime(ts, interval), c: close };
}

const BINANCE = ["https://api.binance.com", "https://data-api.binance.vision"];

/** Binance's public market data has a second address, for places where the first one refuses. */
async function binance(path: string): Promise<unknown> {
  try {
    return await fetchJson<unknown>(BINANCE[0] + path, { headers: UA }, 6_000);
  } catch {
    return fetchJson<unknown>(BINANCE[1] + path, { headers: UA }, 6_000);
  }
}

/** Walks forward. One page is 1000 bars; daily history from 2017 needs a few pages. */
export async function fetchKlines(symbol: string, interval: string, startMs: number, endMs: number): Promise<Kline[]> {
  const out: Kline[] = [];
  let cursor = startMs;
  for (let page = 0; page < 8; page++) {
    const rows = await binance(`/api/v3/klines?symbol=${symbol}&interval=${interval}&startTime=${cursor}&endTime=${endMs}&limit=1000`);
    if (!Array.isArray(rows) || rows.length === 0) break;
    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      const bar = parseKline(row, interval);
      if (bar) out.push(bar);
    }
    const last = num((rows[rows.length - 1] as unknown[])?.[0]);
    if (rows.length < 1000 || last == null || last >= endMs) break;
    cursor = last + 1;
  }
  return out;
}

export interface BxTicker {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
}

export async function fetchTickers(symbols: string[]): Promise<BxTicker[]> {
  const list = encodeURIComponent(JSON.stringify(symbols));
  const json = await binance(`/api/v3/ticker/24hr?symbols=${list}`);
  if (!Array.isArray(json)) throw new Error("Binance tickers unavailable");
  return json as BxTicker[];
}

export interface FundingPrint {
  time: number;
  rate: number;
}

/** Funding is charged every eight hours, so a week is 21 prints. */
export async function fetchFunding(symbol: string): Promise<FundingPrint[]> {
  const rows = await fetchJson<unknown>(`https://fapi.binance.com/fapi/v1/fundingRate?symbol=${symbol}&limit=21`, { headers: UA });
  if (!Array.isArray(rows)) throw new Error("Funding rates unavailable");
  return (rows as { fundingTime?: number; fundingRate?: string }[]).flatMap((row) => {
    const rate = num(row.fundingRate);
    const time = num(row.fundingTime);
    return rate == null || time == null ? [] : [{ time, rate }];
  });
}

interface CmPage {
  data?: Record<string, string>[];
  next_page_url?: string;
  error?: { message?: string };
}

export async function fetchCm(asset: string, metrics: string): Promise<Record<string, string>[]> {
  const out: Record<string, string>[] = [];
  let url = `https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=${asset}&metrics=${encodeURIComponent(metrics)}&frequency=1d&page_size=10000&start_time=2009-01-01`;
  for (let i = 0; i < 6 && url; i++) {
    const json = await fetchJson<CmPage>(url, { headers: UA });
    if (json.error) throw new Error(json.error.message ?? "Coin Metrics unavailable");
    out.push(...(json.data ?? []));
    url = json.next_page_url ?? "";
  }
  return out;
}

export interface FngPoint {
  value: string;
  timestamp: string;
}

export async function fetchFng(): Promise<FngPoint[]> {
  const json = await fetchJson<{ data?: FngPoint[] }>("https://api.alternative.me/fng/?limit=0", { headers: UA });
  if (!json.data?.length) throw new Error("Fear and Greed unavailable");
  return json.data;
}

export interface CmcGlobalPoint {
  /** ISO time, or a date when the bar is one day. */
  t: string;
  cap: number;
  btc: number | null;
  eth: number | null;
}

interface CmcHist {
  data?: {
    quotes?: {
      timestamp?: string;
      btcDominance?: number;
      ethDominance?: number;
      quote?: { name?: string; totalMarketCap?: number; totalVolume24H?: number }[];
    }[];
  };
  status?: { error_code?: number | string; error_message?: string };
}

/**
 * Whole-market history. One response holds about 2200 points; the caller splits longer daily ranges.
 * CoinGecko's public API does not serve this chart.
 */
export async function fetchCmcGlobal(startSec: number, endSec: number, interval: "5m" | "1h" | "1d"): Promise<CmcGlobalPoint[]> {
  const url = `https://api.coinmarketcap.com/data-api/v3/global-metrics/quotes/historical?format=chart&interval=${interval}&timeStart=${startSec}&timeEnd=${endSec}`;
  const json = await fetchJson<CmcHist>(url, { headers: { "User-Agent": "Mozilla/5.0 personal-hub", Accept: "application/json" } });
  const code = json.status?.error_code;
  const quotes = json.data?.quotes;
  if (!quotes || (code != null && String(code) !== "0")) {
    throw new Error(json.status?.error_message ?? "CoinMarketCap global chart unavailable");
  }
  const daily = interval === "1d";
  const out: CmcGlobalPoint[] = [];
  for (const row of quotes) {
    if (!row.timestamp) continue;
    const usd = row.quote?.find((q) => q.name === "USD") ?? row.quote?.[0];
    const cap = num(usd?.totalMarketCap);
    if (cap == null || cap <= 0) continue;
    out.push({
      t: daily ? row.timestamp.slice(0, 10) : row.timestamp,
      cap,
      btc: num(row.btcDominance),
      eth: num(row.ethDominance),
    });
  }
  return out;
}
