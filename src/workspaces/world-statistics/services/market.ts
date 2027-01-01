import "server-only";
import { capCurrency } from "@/lib/currency";
import type { Company, MarketItem, MarketResponse, Observation, PeriodId, QuoteSnapshot, RegionId } from "@/lib/types";
import { periodStart } from "@/lib/periods";
import { aiCompaniesFor } from "../config/universes";
import { soundObservations } from "@/lib/data/check";
import { cached, HOUR } from "@/lib/server/cache";
import {
  barInterval,
  fetchFxToUsd,
  fetchYahooHistory,
  fetchYahooQuotes,
  isSharedInterval,
  isYahooLimitedError,
  mapLimit,
  type YahooHistory,
} from "@/lib/server/providers/yahoo";

const PRICE_TTL = 15 * 60 * 1000;

/** How far back each bar size is used: daily bars up to a year, weekly ones up to five. */
const REACH: Record<string, PeriodId> = { "1d": "5y", "1wk": "10y", "1mo": "20y" };

/** A window without trades is an answer. A price a hundred times off the ones before it is not. */
const soundHistory = (loaded: YahooHistory, before?: YahooHistory): YahooHistory =>
  loaded.points.length === 0 ? loaded : { ...loaded, points: soundObservations(loaded.points, before?.points) };

async function history(symbol: string, period: PeriodId) {
  const interval = barInterval(period);
  // One daily (or weekly, monthly) download covers every period that uses that bar size.
  if (isSharedInterval(interval)) {
    return cached(`yahoo:hist:v4:${symbol}:${interval}`, PRICE_TTL, () => fetchYahooHistory(symbol, REACH[interval] ?? "20y", interval), { failMs: 60_000, check: soundHistory });
  }
  return cached(`yahoo:hist:v4:${symbol}:${period}`, PRICE_TTL, () => fetchYahooHistory(symbol, period), { failMs: 60_000, check: soundHistory });
}

function pctChange(points: Observation[]): number | null {
  if (points.length < 2) return null;
  return (points[points.length - 1][1] / points[0][1] - 1) * 100;
}

/**
 * The return starts at the last price that was already printed when the window opened.
 * A company is "partial" only when it listed during the window, or when no earlier bar exists.
 * A closed exchange is not partial: Shanghai's Monday open is not a new listing.
 */
function applyWindow(points: Observation[], period: PeriodId, firstTrade: number | null): { points: Observation[]; partial: boolean } {
  if (points.length === 0) return { points, partial: false };
  const start = periodStart(period).getTime();
  const intraday = points[0][0].includes("T");
  // A daily bar stands for that session's close, so it counts only if the close was before the window opened.
  const timeOf = (iso: string) => (intraday ? Date.parse(iso) : Date.parse(`${iso}T23:59:59Z`));
  let base = -1;
  for (let i = 0; i < points.length; i++) {
    if (timeOf(points[i][0]) <= start) base = i;
    else break;
  }
  const listedAfter = firstTrade != null && firstTrade * 1000 > start + 36 * 60 * 60 * 1000;
  return { points: base >= 0 ? points.slice(base) : points, partial: listedAfter || base < 0 };
}

/**
 * Prices for a small batch of tickers.
 * The markets page calls this many times. One call never walks the whole exchange:
 * a serverless invocation only has about ten seconds.
 */
export async function priceSymbols(symbols: string[], period: PeriodId): Promise<{
  quotes: QuoteSnapshot[];
  missing: string[];
  stale: boolean;
  capsAvailable: boolean;
  /** True when Yahoo asked us to slow down. Callers should stop and say so. */
  limited: boolean;
  /** How many tickers got no answer at all, which is not the same as a window without trades. */
  failed: number;
}> {
  const unique = [...new Set(symbols)];
  let limited = false;
  const histories = await mapLimit(unique, 6, async (symbol) => {
    try {
      return await history(symbol, period);
    } catch (err) {
      if (isYahooLimitedError(err)) limited = true;
      return null;
    }
  });

  // Nobody answered, so market values and exchange rates would only add to the wait.
  const failed = histories.filter((h) => h === null).length;
  if (failed === unique.length) return { quotes: [], missing: unique, stale: false, capsAvailable: false, limited, failed };

  let quoteMap: Awaited<ReturnType<typeof fetchYahooQuotes>> = {};
  let capsAvailable = unique.length > 0;
  let stale = false;
  if (unique.length > 0 && !limited) {
    try {
      const quoted = await cached(`yahoo:quotes:${[...unique].sort().join(",")}`, PRICE_TTL, () => fetchYahooQuotes(unique));
      quoteMap = quoted.data;
      stale = quoted.stale;
    } catch (err) {
      capsAvailable = false;
      if (isYahooLimitedError(err)) limited = true;
    }
  }

  const currencies = histories.map((h) => h?.data.currency ?? "").filter(Boolean);
  let fx: Record<string, number> = { USD: 1 };
  try {
    fx = (await cached(`yahoo:fx:${[...new Set(currencies)].sort().join(",")}`, HOUR, () => fetchFxToUsd(currencies))).data;
  } catch {
    // Without FX, a non-USD cap cannot be compared with the others. It stays null.
  }

  const quotes: QuoteSnapshot[] = [];
  const missing: string[] = [];
  unique.forEach((symbol, i) => {
    const h = histories[i];
    if (!h || h.data.points.length === 0) {
      missing.push(symbol);
      return;
    }
    stale ||= h.stale;
    const data: YahooHistory = h.data;
    const windowed = applyWindow(data.points, period, data.firstTrade);
    if (windowed.points.length === 0) {
      missing.push(symbol);
      return;
    }
    const q = quoteMap[symbol];
    const cap = q?.marketCap ?? null;
    const rate = fx[capCurrency(data.currency)];
    quotes.push({
      symbol,
      exchange: data.exchange,
      currency: data.currency,
      price: windowed.points[windowed.points.length - 1][1],
      marketCap: cap,
      marketCapUsd: cap !== null && rate ? cap * rate : null,
      changePct: pctChange(windowed.points),
      firstDate: windowed.points[0][0],
      partial: windowed.partial,
      points: windowed.points,
    });
  });

  return { quotes, missing, stale, capsAvailable, limited, failed };
}

function itemsFrom(companies: Company[], priced: Awaited<ReturnType<typeof priceSymbols>>) {
  const bySymbol = new Map(priced.quotes.map((q) => [q.symbol, q]));
  const items: MarketItem[] = [];
  const series: Record<string, Observation[]> = {};
  const missing = new Set(priced.missing);
  for (const company of companies) {
    const quote = bySymbol.get(company.symbol);
    if (!quote) {
      missing.add(company.symbol);
      continue;
    }
    series[company.symbol] = quote.points;
    items.push({
      ...company,
      exchange: quote.exchange,
      currency: quote.currency,
      price: quote.price,
      marketCap: quote.marketCap,
      capCurrency: capCurrency(quote.currency) || "USD",
      marketCapUsd: quote.marketCapUsd,
      changePct: quote.changePct,
      firstDate: quote.firstDate,
      partial: quote.partial,
    });
  }
  return { items, series, missing: [...missing] };
}

/** The identified AI companies of a region with their prices. */
export async function getAiCompanies(region: RegionId, period: PeriodId): Promise<MarketResponse> {
  const companies = aiCompaniesFor(region);
  const priced = await priceSymbols(
    companies.map((c) => c.symbol),
    period,
  );
  // An unreachable source is an error to retry, not a market without trades.
  if (companies.length > 0 && priced.failed === companies.length) throw new Error("The price source did not answer");
  return {
    region,
    period,
    ...itemsFrom(companies, priced),
    fetchedAt: new Date().toISOString(),
    stale: priced.stale,
    capsAvailable: priced.capsAvailable && priced.quotes.some((q) => q.marketCapUsd !== null),
    limited: priced.limited,
  };
}
