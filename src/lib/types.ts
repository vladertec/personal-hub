export type RegionId = "us" | "cn" | "eu" | "world" | "se" | "ua";
export type PeriodId =
  | "5m"
  | "30m"
  | "1h"
  | "3h"
  | "1d"
  | "3d"
  | "1w"
  | "1m"
  | "2m"
  | "3m"
  | "4m"
  | "6m"
  | "1y"
  | "5y"
  | "10y"
  | "20y"
  | "max";
export type ViewId = "heatmap" | "line" | "bars";
export type Frequency = "D" | "W" | "M" | "Q" | "A";
export type SeriesFreshness = "current" | "delayed" | "outdated";
export type Lang = "en" | "uk" | "ru";

/** Text in all supported UI languages. */
export type L10n = Record<Lang, string>;

export type Observation = [date: string, value: number];

export interface SourceRef {
  name: string;
  url: string;
  dataset?: string;
}

/** A single resolved time series, as returned by the server API. */
export interface SeriesResult {
  id: string;
  label: string;
  unit: string;
  frequency: Frequency;
  geography: string;
  source: SourceRef;
  observations: Observation[];
  /** Values the publisher gave that cannot be true for this unit. */
  dropped?: { count: number; from: string; to: string };
  fetchedAt: string;
  /** The publisher did not answer, so this is the last copy that did load. */
  stale: boolean;
  /** Whether the next observation is overdue, judged by the series' own calendar. */
  freshness?: SeriesFreshness;
  /** Days between the end of a period and its usual publication. */
  lag?: number;
  /** Set when an official mirror of the same series answered instead of the publisher. */
  via?: SourceRef;
  note?: string;
  error?: string;
}

export interface SeriesBatchResponse {
  series: Record<string, SeriesResult>;
  fetchedAt: string;
}

export interface IndicatorResponse {
  key: string;
  region: RegionId | "compare";
  status: "ok" | "unavailable" | "error";
  series: SeriesResult[];
  note?: L10n;
}

export type AiSubsector =
  | "models"
  | "semis"
  | "cloud"
  | "software"
  | "robotics"
  | "networking"
  | "power";

export type MarketSector =
  | "technology"
  | "financials"
  | "energy"
  | "healthcare"
  | "industrials"
  | "consumer"
  | "materials"
  | "utilities"
  | "communications"
  | "realestate"
  /** The exchange file did not publish a sector we can map. */
  | "other";

export type AiExposure = "focused" | "diversified" | "supplier";

export interface Company {
  symbol: string;
  name: string;
  /** Bucket used for region views. Every company belongs to exactly one bucket. */
  bucket: "us" | "cn" | "eu" | "row";
  /** ISO country of domicile / headquarters. */
  country: string;
  group: AiSubsector | MarketSector;
  exposure?: AiExposure;
  listingNote?: string;
}

export interface MarketItem extends Company {
  exchange: string;
  currency: string;
  price: number | null;
  marketCap: number | null;
  /** Currency of `marketCap`. USD when the number is the listing's dollar cap rather than the quote. */
  capCurrency: string;
  marketCapUsd: number | null;
  changePct: number | null;
  /** First date in the selected window; differs from requested start if listing is newer. */
  firstDate: string | null;
  partial: boolean;
}

export interface MarketResponse {
  region: RegionId;
  period: PeriodId;
  items: MarketItem[];
  series: Record<string, Observation[]>;
  missing: string[];
  fetchedAt: string;
  stale: boolean;
  capsAvailable: boolean;
  limited?: boolean;
}

/** One company's price for the selected period. `points` is the chart series. */
export interface QuoteSnapshot {
  symbol: string;
  exchange: string;
  currency: string;
  price: number | null;
  marketCap: number | null;
  marketCapUsd: number | null;
  changePct: number | null;
  firstDate: string | null;
  partial: boolean;
  points: Observation[];
}

export interface ChunkResponse {
  quotes: QuoteSnapshot[];
  missing: string[];
  stale: boolean;
  capsAvailable: boolean;
  limited: boolean;
}

/** A listed company plus a market cap when the exchange file itself publishes one. */
export interface ListingCompany extends Company {
  /** USD market cap used for ranking: Nasdaq's screener for US listings, Yahoo's daily quote for the rest. */
  feedCapUsd: number | null;
}

export interface ListingsResponse {
  region: RegionId;
  /** Largest market cap first. The first answer holds only the largest. */
  companies: ListingCompany[];
  /** Every company of the region. */
  total: number;
  fetchedAt: string;
  stale: boolean;
  /** True when at least one exchange file could not be loaded. */
  partial: boolean;
  /** False when the daily market-cap ranking failed; the order is then the exchange's own. */
  ranked: boolean;
}

