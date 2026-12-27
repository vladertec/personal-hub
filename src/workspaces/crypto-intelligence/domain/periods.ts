import { periodMs, periodStart } from "@/lib/periods";
import type { PeriodId } from "@/lib/types";

/** Today, this week, a season, a cycle, everything the source has. */
export const CRYPTO_PERIODS = ["1d", "1w", "1m", "3m", "6m", "1y", "5y", "max"] as const;

export type CryptoPeriodId = (typeof CRYPTO_PERIODS)[number];

/** Windows drawn from daily closes, so that "50 days" on the trend page always means days. */
export const TREND_PERIODS: CryptoPeriodId[] = ["6m", "1y", "5y", "max"];
/** Mood is measured once a day. A shorter window would be a few dots. */
export const MOOD_PERIODS: CryptoPeriodId[] = ["1m", "3m", "1y", "5y", "max"];

const PERIOD_SET = new Set<string>(CRYPTO_PERIODS);

export function isCryptoPeriod(value: string | null): value is CryptoPeriodId {
  return value != null && PERIOD_SET.has(value);
}

export interface BarSpec {
  /** Binance kline interval. */
  interval: string;
  ms: number;
  /** How many of these bars fit in a 365-day year. Crypto does not close on weekends. */
  perYear: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function barSpec(period: CryptoPeriodId): BarSpec {
  switch (period) {
    case "1d":
      return { interval: "5m", ms: 5 * MINUTE, perYear: 365 * 24 * 12 };
    case "1w":
      return { interval: "1h", ms: HOUR, perYear: 365 * 24 };
    case "1m":
    case "3m":
      return { interval: "4h", ms: 4 * HOUR, perYear: 365 * 6 };
    default:
      return { interval: "1d", ms: DAY, perYear: 365 };
  }
}

export function perYear(interval: string): number {
  if (interval === "5m") return 365 * 24 * 12;
  if (interval === "1h") return 365 * 24;
  if (interval === "4h") return 365 * 6;
  return 365;
}

export function windowStart(period: CryptoPeriodId, now = new Date()): Date {
  if (period === "max") return new Date(0);
  return periodStart(period as PeriodId, now);
}

export function cryptoPeriodMs(period: CryptoPeriodId): number {
  if (period === "max") return Number.POSITIVE_INFINITY;
  return periodMs(period as PeriodId);
}

/**
 * Bar size for the whole-market chart. CoinMarketCap keeps about 2200 points per request,
 * so a month stays hourly and anything longer is one day.
 */
export function globalInterval(period: CryptoPeriodId): "5m" | "1h" | "1d" {
  if (period === "1d") return "5m";
  return period === "1w" || period === "1m" ? "1h" : "1d";
}

/** CoinGecko's public chart picks the spacing from `days`. Used only when Binance is down. */
export function geckoDays(period: CryptoPeriodId): "1" | "7" | "30" | "90" | "365" {
  const ms = cryptoPeriodMs(period);
  if (ms <= DAY) return "1";
  if (ms <= 7 * DAY) return "7";
  if (ms <= 31 * DAY) return "30";
  if (ms <= 92 * DAY) return "90";
  return "365";
}

export function geckoInterval(days: string): string {
  if (days === "1") return "5m";
  if (days === "365") return "1d";
  return "1h";
}
