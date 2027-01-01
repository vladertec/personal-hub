import type { SalesOf } from "@/lib/data/luxury";
import type { MoodPart } from "@/lib/data/mood";
import type { OriginId } from "@/lib/data/origins";
import type { Frequency } from "@/lib/types";

/** Where a series comes from. Each variant maps to one provider module. */
export type ProviderSpec =
  | { provider: "fred"; id: string }
  | { provider: "worldbank"; country: string; indicator: string }
  | { provider: "eurostat"; dataset: string; params: Record<string, string> }
  | { provider: "ecb"; flow: string; key: string }
  | { provider: "imf"; country: string; indicator: string }
  /** BIS bulk download. `key` is the "Series" column of the file, e.g. "Q:SE:H". */
  | { provider: "bis"; file: BisFile; key: string }
  | { provider: "oecd"; flow: string; key: string; area: string }
  /** DBnomics mirror of an official dataset. Used only as a same-series fallback. `monthStart` for datasets that date a month by its last day. */
  | { provider: "dbnomics"; path: string; monthStart?: true }
  /** The office behind a FRED series. Used only as a same-series fallback. */
  | { provider: "origin"; id: OriginId }
  | { provider: "gpr"; column: string }
  | { provider: "gpr_daily"; column: string }
  | {
      provider: "owid";
      slug: string;
      entity: string;
      column: string;
    }
  | { provider: "yahoo"; symbol: string }
  | { provider: "portwatch"; id: string }
  | { provider: "nyfed_gscpi" }
  | { provider: "tpu" }
  | { provider: "nyfed_recession" }
  | { provider: "sf_news" }
  | { provider: "epoch_ai"; area: "world" | "us" | "cn" }
  /** Calculated here from five market series. */
  | { provider: "market_mood"; part: "mood" | MoodPart }
  | { provider: "ember_power"; area: string }
  | { provider: "ember_ev"; area: string; metric: "share" | "share12" }
  | { provider: "fao"; column: string }
  | { provider: "scb_vacancies"; measure: "total" | "advertised" | "unadvertised" }
  /** New IT job ads per month, or the share of them with a word in the text. */
  | { provider: "jobtech"; area: "stockholm" | "sweden"; measure: "all" | "developers" | "ai" | "senior" | "junior" }
  | { provider: "scb_jobless"; region: "00" | "01" }
  | { provider: "af_notices" }
  | { provider: "defillama"; dataset: "stablecoins" | "tvl" }
  | { provider: "crypto_daily"; asset: "btc" | "eth" }
  /** From a file in this project, copied from the companies' reports. */
  | { provider: "luxury_sales"; of: SalesOf }
  /** Calculated here from the prices of ten companies. */
  | { provider: "luxury_basket" }
  /** Calculated here from the prices and share counts of a fixed list of companies. */
  | { provider: "ai_index"; region: "world" | "us" | "cn" | "eu" }
  | { provider: "cpb_trade"; code: string }
  /** World Bank commodity prices. `column` is the name in the head of the workbook. */
  | { provider: "pink_sheet"; column: string }
  | { provider: "bag_prices" }
  | { provider: "brand_interest"; brand: "together" | "hermes" | "vuitton" | "chanel" | "gucci" | "dior" };

export type BisFile = "CBPOL" | "LONG_CPI" | "DSR" | "SPP";

/**
 * "yoy"      index level -> % change against the same date one year earlier
 * "drawdown" price -> % below its running peak
 * "ma7"      7-day moving average of a daily count with a strong weekday pattern
 * "tonne"    price of a pound -> price of a metric ton
 */
export type TransformId = "yoy" | "drawdown" | "ma7" | "tonne";

export type SeriesSpec = ProviderSpec & {
  label: string;
  unit: string;
  freq: Frequency;
  geography: string;
  transform?: TransformId;
  note?: string;
  /** Days between the end of the period and its normal publication. */
  lag?: number;
  /** Oldest date to send, for long histories that no page shows in full. */
  from?: string;
  /**
   * Mirrors of this exact series, tried in order when the publisher fails.
   * A different indicator is never allowed here. The UI names the mirror used.
   */
  fallback?: ProviderSpec[];
};
