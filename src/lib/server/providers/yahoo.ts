import "server-only";
import type { Observation, PeriodId } from "@/lib/types";
import { periodStart } from "@/lib/periods";
import { fetchJson, inTime } from "../http";

const UA = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36" };
const HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];

/**
 * Yahoo answers at two addresses. The second is asked when the first is down, not when Yahoo says
 * "too many requests". It usually needs half a second, so a page does not wait long for silence.
 */
async function yahooJson<T>(path: string, headers: Record<string, string>): Promise<T> {
  try {
    return await fetchJson<T>(HOSTS[0] + path, { headers }, 5_000);
  } catch (error) {
    if (isYahooLimitedError(error) || /HTTP 4\d\d/.test(String(error))) throw error;
    return fetchJson<T>(HOSTS[1] + path, { headers }, 3_000);
  }
}

export interface YahooHistory {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  points: Observation[];
  /** Unix seconds of the first trade, when Yahoo publishes it. */
  firstTrade: number | null;
}

interface ChartResponse {
  chart: {
    result:
      | {
          meta: {
            symbol: string;
            currency: string | null;
            fullExchangeName?: string;
            longName?: string;
            shortName?: string;
            gmtoffset?: number;
            exchangeTimezoneName?: string;
            firstTradeDate?: number;
          };
          timestamp?: number[];
          indicators: { quote: { close: (number | null)[] }[] };
        }[]
      | null;
    error: { description: string } | null;
  };
}

const dayFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * The exchange's calendar date of a bar. Yahoo's `gmtoffset` is today's offset: in winter it
 * would move every summer bar of a futures contract, stamped at midnight, to the day before.
 */
export function tradingDay(seconds: number, timeZone: string): string {
  let format = dayFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    dayFormats.set(timeZone, format);
  }
  return format.format(seconds * 1000);
}

/** Matches the start of the analytics history. Older bars add weight and no use. */
const OLDEST = Date.UTC(1985, 0, 1);

const INTRADAY = new Set(["1m", "2m", "5m", "15m", "30m", "60m", "1h"]);

/** Windows where a daily bar would misrepresent the requested range. */
const SUB_DAY = new Set<PeriodId>(["5m", "30m", "1h", "3h", "1d"]);

/** Bar size that keeps a sensible number of points per window. */
export function barInterval(period: PeriodId): string {
  if (period === "5m" || period === "30m" || period === "1h") return "1m";
  if (period === "3h" || period === "1d") return "5m";
  if (period === "3d") return "15m";
  if (period === "1w") return "30m";
  if (period === "5y") return "1wk";
  if (period === "10y" || period === "20y") return "1mo";
  return "1d";
}

/** Daily, weekly, and monthly bars are cached once per symbol and sliced per period. */
export function isSharedInterval(interval: string): boolean {
  return interval === "1d" || interval === "1wk" || interval === "1mo";
}

let session: { cookie: string; crumb: string; at: number } | null = null;
let cooldownUntil = 0;

export function isYahooLimitedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("Yahoo rate limited") || msg.includes("HTTP 429");
}

function assertReady() {
  if (Date.now() < cooldownUntil) throw new Error("Yahoo rate limited");
}

function noteFailure(err: unknown) {
  if (isYahooLimitedError(err)) cooldownUntil = Date.now() + 60_000;
}

/** Quote calls need a cookie. A 401 drops it so the next call signs in again. */
async function getSession(force = false) {
  assertReady();
  if (!force && session && Date.now() - session.at < 30 * 60 * 1000) return session;
  const cookie = await inTime("https://fc.yahoo.com", 5_000, async (signal) => {
    const res = await fetch("https://fc.yahoo.com", { headers: UA, redirect: "manual", signal });
    return (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  });
  const { status, crumb } = await inTime(HOSTS[0], 5_000, async (signal) => {
    const res = await fetch(`${HOSTS[0]}/v1/test/getcrumb`, { headers: { ...UA, Cookie: cookie }, signal });
    return { status: res.status, crumb: await res.text() };
  });
  if (status === 429) {
    cooldownUntil = Date.now() + 60_000;
    throw new Error("Yahoo rate limited");
  }
  if (status !== 200 || !crumb || crumb.includes("<")) throw new Error("Yahoo crumb unavailable");
  session = { cookie, crumb, at: Date.now() };
  return session;
}

async function loadHistory(symbol: string, period: PeriodId, interval: string): Promise<YahooHistory> {
  assertReady();
  // Intraday bars need the previous session: the price at the window start is often from the day before.
  const lookbackSec = INTRADAY.has(interval) ? 4 * 24 * 60 * 60 : 0;
  const from = Math.max(periodStart(period).getTime(), OLDEST);
  const p1 = Math.floor(from / 1000) - lookbackSec;
  const p2 = Math.floor(Date.now() / 1000);
  const path = `/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=${interval}`;
  let json: ChartResponse;
  try {
    json = await yahooJson<ChartResponse>(path, UA);
  } catch (err) {
    noteFailure(err);
    throw err;
  }
  const r = json.chart.result?.[0];
  if (!r) throw new Error(json.chart.error?.description ?? `No data for ${symbol}`);

  const closes = r.indicators.quote[0]?.close ?? [];
  const zone = r.meta.exchangeTimezoneName;
  const offset = r.meta.gmtoffset ?? 0;
  const intraday = INTRADAY.has(interval);
  const points: Observation[] = [];
  (r.timestamp ?? []).forEach((ts, i) => {
    const c = closes[i];
    // A close of zero is a gap in the file. A negative one is not: oil ended a day of 2020 below zero.
    if (!c) return;
    // Intraday is real UTC, so New York and Shanghai can share one axis.
    // A daily bar keeps the exchange's calendar date. "2026-10-27" is that trading day.
    const date = intraday
      ? new Date(ts * 1000).toISOString()
      : zone
        ? tradingDay(ts, zone)
        : new Date((ts + offset) * 1000).toISOString().slice(0, 10);
    if (points.length && points[points.length - 1][0] === date) points[points.length - 1] = [date, c];
    else points.push([date, c]);
  });

  return {
    symbol,
    name: r.meta.longName ?? r.meta.shortName ?? symbol,
    exchange: r.meta.fullExchangeName ?? "",
    currency: r.meta.currency ?? "",
    points,
    firstTrade: r.meta.firstTradeDate ?? null,
  };
}

/**
 * Split-adjusted prices. A sub-day request never falls back to a daily bar:
 * that would draw a one-day move as if it happened in five minutes.
 */
export async function fetchYahooHistory(
  symbol: string,
  period: PeriodId,
  interval = barInterval(period),
): Promise<YahooHistory> {
  try {
    const data = await loadHistory(symbol, period, interval);
    if (data.points.length >= 2 || !INTRADAY.has(interval) || SUB_DAY.has(period)) return data;
  } catch (err) {
    if (!INTRADAY.has(interval) || SUB_DAY.has(period)) throw err;
  }
  return loadHistory(symbol, period, "1d");
}

export interface YahooQuote {
  symbol: string;
  marketCap: number | null;
  price: number | null;
  currency: string;
  sharesOutstanding: number | null;
  longName?: string;
}

interface QuoteRow {
  symbol: string;
  marketCap?: number;
  regularMarketPrice?: number;
  currency?: string;
  sharesOutstanding?: number;
  longName?: string;
  shortName?: string;
  displayName?: string;
}

async function quoteChunk(symbols: string[], forceSession: boolean): Promise<QuoteRow[]> {
  const s = await getSession(forceSession);
  try {
    const json = await yahooJson<{ quoteResponse: { result: QuoteRow[] } }>(
      `/v7/finance/quote?symbols=${symbols.map(encodeURIComponent).join(",")}&crumb=${encodeURIComponent(s.crumb)}`,
      { ...UA, Cookie: s.cookie },
    );
    return json.quoteResponse.result ?? [];
  } catch (err) {
    noteFailure(err);
    const msg = err instanceof Error ? err.message : "";
    if (!forceSession && (msg.includes("HTTP 401") || msg.includes("HTTP 403"))) {
      session = null;
      return quoteChunk(symbols, true);
    }
    throw err;
  }
}

/** `batch` up to ~200 works; larger lists run three requests at a time. */
export async function fetchYahooQuotes(symbols: string[], batch = 40): Promise<Record<string, YahooQuote>> {
  assertReady();
  const out: Record<string, YahooQuote> = {};
  const chunks: string[][] = [];
  for (let i = 0; i < symbols.length; i += batch) chunks.push(symbols.slice(i, i + batch));
  const responses = await mapLimit(chunks, 3, (chunk) => quoteChunk(chunk, false));
  for (const rows of responses) {
    for (const q of rows) {
      const name = q.longName || q.displayName || q.shortName;
      out[q.symbol] = {
        symbol: q.symbol,
        marketCap: q.marketCap ?? null,
        price: q.regularMarketPrice ?? null,
        currency: q.currency ?? "",
        sharesOutstanding: q.sharesOutstanding ?? null,
        longName: name && name !== "-" ? name : undefined,
      };
    }
  }
  return out;
}

/**
 * Sector from Yahoo's company profile. One request per symbol, so callers
 * should ask only for the names a reader will actually see.
 */
export async function fetchYahooSectors(symbols: string[]): Promise<Record<string, string>> {
  if (symbols.length === 0) return {};
  assertReady();
  const s = await getSession();
  const pairs = await mapLimit(symbols, 5, async (symbol) => {
    try {
      const json = await yahooJson<{ quoteSummary?: { result?: { assetProfile?: { sector?: string } }[] } }>(
        `/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=assetProfile&crumb=${encodeURIComponent(s.crumb)}`,
        { ...UA, Cookie: s.cookie },
      );
      return [symbol, json.quoteSummary?.result?.[0]?.assetProfile?.sector ?? ""] as const;
    } catch (err) {
      noteFailure(err);
      return [symbol, ""] as const;
    }
  });
  const out: Record<string, string> = {};
  for (const [symbol, sector] of pairs) if (sector) out[symbol] = sector;
  return out;
}

/** Converts a currency code to a USD multiplier. London quotes in pence (GBp). */
export async function fetchFxToUsd(currencies: string[]): Promise<Record<string, number>> {
  const rates: Record<string, number> = { USD: 1 };
  const needed = [...new Set(currencies.map((c) => (c === "GBp" ? "GBP" : c)))].filter((c) => c && c !== "USD");
  await Promise.all(
    needed.map(async (c) => {
      const h = await fetchYahooHistory(`${c}USD=X`, "1m");
      const last = h.points[h.points.length - 1];
      if (last) rates[c] = last[1];
    }),
  );
  if (rates.GBP) rates.GBp = rates.GBP / 100;
  return rates;
}

/** Runs async jobs with a small concurrency limit to stay polite to the API. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}
