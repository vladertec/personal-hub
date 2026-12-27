import type { Observation } from "@/lib/types";
import type { AssetId } from "../config/assets";
import type { CryptoPeriodId } from "./periods";

export interface Note {
  id: string;
  vars?: Record<string, string>;
}

export interface AssetQuote {
  id: AssetId;
  price: number | null;
  change24h: number | null;
  marketCap: number | null;
  ath: number | null;
  athDate: string | null;
  /** CoinGecko's distance from the high. Negative means the price is below it. */
  athDistancePct: number | null;
  source: "coingecko" | "binance";
}

export interface OverviewResponse {
  assets: AssetQuote[];
  fetchedAt: string;
  stale: boolean;
  notices: Note[];
}

export interface AssetMarket {
  id: AssetId;
  /** Includes indicator lookback when the request asked for it. */
  price: Observation[];
  /** Set when this coin's history starts after the requested window. */
  partialFrom: string | null;
}

export interface MarketResponse {
  period: CryptoPeriodId;
  /** Points at or after this stamp are the window. Earlier points are lookback for indicators. */
  windowStart: string;
  interval: string;
  perYear: number;
  priceSource: "binance" | "coingecko" | "coinmetrics";
  assets: AssetMarket[];
  fetchedAt: string;
  stale: boolean;
  notices: Note[];
}

export interface FundingRow {
  id: AssetId;
  /** Mean 8-hour rate of the last week, as a fraction (0.0001 = 0.01%). */
  rate: number | null;
}

export interface VolatilityRow {
  id: AssetId;
  /** Annualized standard deviation of log returns, in percent. */
  annualized: number | null;
  samples: number;
  rolling: Observation[];
}

export interface SentimentResponse {
  fearGreed: { value: number; at: string; history: Observation[] } | null;
  funding: FundingRow[];
  volatility: VolatilityRow[];
  interval: string;
  fetchedAt: string;
  stale: boolean;
  notices: Note[];
}

export interface GlobalResponse {
  period: CryptoPeriodId;
  /** 5m, 1h or 1d. Daily points are dates; finer points carry a time. */
  interval: string;
  marketCap: Observation[];
  btcDominance: Observation[];
  ethDominance: Observation[];
  /** 100 minus Bitcoin and Ethereum. Stablecoins sit in this share. */
  restDominance: Observation[];
  /** Latest cap against the cap about 24 hours earlier. Null when that point is missing. */
  change24h: number | null;
  fetchedAt: string;
  stale: boolean;
  notices: Note[];
}
