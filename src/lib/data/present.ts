import { freshnessOf } from "@/lib/freshness";
import { ORIGINS } from "./origins";
import type { Observation, SeriesResult, SourceRef } from "@/lib/types";
import type { BisFile, ProviderSpec, SeriesSpec } from "@/lib/server/providers/specs";

const BIS_NAMES: Record<BisFile, [name: string, topic: string]> = {
  CBPOL: ["Central bank policy rates", "CBPOL"],
  LONG_CPI: ["Consumer prices", "CPI"],
  DSR: ["Debt service ratios", "DSR"],
  SPP: ["Residential property prices", "RPP"],
};

/** Who produced the numbers that Our World in Data republishes. */
const OWID_ORIGIN: Record<string, string> = {
  "deaths-in-armed-conflicts-by-region": "UCDP data",
  "number-of-armed-conflicts": "UCDP data",
  "private-investment-in-artificial-intelligence": "Quid data via Stanford AI Index",
};

const INVESTOR_PAGES = {
  together: { name: "LVMH, Hermès, Kering, Richemont", url: "https://www.lvmh.com/en/investors" },
  lvmh: { name: "LVMH", url: "https://www.lvmh.com/en/investors" },
  hermes: { name: "Hermès", url: "https://finance.hermes.com/en/" },
  kering: { name: "Kering", url: "https://www.kering.com/en/finance/" },
  richemont: { name: "Richemont", url: "https://www.richemont.com/investors/results-reports-presentations/" },
};

const WB_ISO2: Record<string, string> = { USA: "US", CHN: "CN", EUU: "EU", WLD: "1W", SWE: "SE", UKR: "UA" };

export function sourceFor(spec: ProviderSpec): SourceRef {
  switch (spec.provider) {
    case "fred":
      return { name: "FRED, Federal Reserve Bank of St. Louis", url: `https://fred.stlouisfed.org/series/${spec.id}`, dataset: spec.id };
    case "worldbank":
      return {
        name: "World Bank — World Development Indicators",
        url: `https://data.worldbank.org/indicator/${spec.indicator}?locations=${WB_ISO2[spec.country] ?? spec.country}`,
        dataset: spec.indicator,
      };
    case "eurostat":
      return { name: "Eurostat", url: `https://ec.europa.eu/eurostat/databrowser/view/${spec.dataset}/default/table`, dataset: spec.dataset };
    case "ecb":
      return { name: "European Central Bank Data Portal", url: `https://data.ecb.europa.eu/data/datasets/${spec.flow}/${spec.flow}.${spec.key}`, dataset: `${spec.flow}.${spec.key}` };
    case "imf":
      return { name: "IMF — World Economic Outlook", url: `https://www.imf.org/external/datamapper/${spec.indicator}@WEO`, dataset: `WEO ${spec.indicator}` };
    case "bis":
      return { name: `BIS — ${BIS_NAMES[spec.file][0]}`, url: `https://data.bis.org/topics/${BIS_NAMES[spec.file][1]}`, dataset: `WS_${spec.file} ${spec.key}` };
    case "oecd":
      return { name: "OECD Data Explorer", url: "https://data-explorer.oecd.org/", dataset: spec.flow };
    case "gpr":
      return { name: "Caldara & Iacoviello — Geopolitical Risk Index", url: "https://www.matteoiacoviello.com/gpr.htm", dataset: spec.column };
    case "dbnomics":
      return { name: "DBnomics", url: `https://db.nomics.world/${spec.path}`, dataset: spec.path };
    case "origin":
      return { ...ORIGINS[spec.id], dataset: spec.id };
    case "gpr_daily":
      return { name: "Caldara & Iacoviello — Geopolitical Risk Index", url: "https://www.matteoiacoviello.com/gpr.htm", dataset: spec.column };
    case "owid":
      return { name: `Our World in Data (${OWID_ORIGIN[spec.slug] ?? "compiled dataset"})`, url: `https://ourworldindata.org/grapher/${spec.slug}`, dataset: spec.slug };
    case "yahoo":
      return { name: "Yahoo Finance", url: `https://finance.yahoo.com/quote/${encodeURIComponent(spec.symbol)}`, dataset: spec.symbol };
    case "portwatch":
      return { name: "IMF PortWatch", url: "https://portwatch.imf.org/", dataset: `Daily chokepoint transits, ${spec.id}` };
    case "nyfed_gscpi":
      return { name: "Federal Reserve Bank of New York", url: "https://www.newyorkfed.org/research/policy/gscpi", dataset: "GSCPI" };
    case "tpu":
      return { name: "Caldara, Iacoviello et al. — Trade Policy Uncertainty", url: "https://www.matteoiacoviello.com/tpu.htm", dataset: "TPU" };
    case "nyfed_recession":
      return { name: "Federal Reserve Bank of New York", url: "https://www.newyorkfed.org/research/capital_markets/ycfaq", dataset: "Yield curve recession model" };
    case "sf_news":
      return { name: "Federal Reserve Bank of San Francisco", url: "https://www.frbsf.org/research-and-insights/data-and-indicators/daily-news-sentiment-index/", dataset: "Daily News Sentiment Index" };
    case "epoch_ai":
      return { name: "Epoch AI", url: "https://epoch.ai/benchmarks/eci", dataset: "Epoch Capabilities Index" };
    case "market_mood":
      return { name: "Yahoo Finance, FRED", url: "https://fred.stlouisfed.org/series/BAA10Y", dataset: "^GSPC, ^SOX, GC=F, VIXCLS, BAA10Y" };
    case "ember_power":
      return { name: "Ember", url: "https://ember-energy.org/data/monthly-electricity-data/", dataset: "Monthly electricity demand" };
    case "ember_ev":
      return { name: "Ember", url: "https://ember-energy.org/data/electric-vehicle-sales/", dataset: "Monthly EV sales" };
    case "fao":
      return { name: "FAO", url: "https://www.fao.org/worldfoodsituation/foodpricesindex/en/", dataset: spec.column };
    case "scb_vacancies":
      return { name: "Statistics Sweden (SCB)", url: "https://www.statistikdatabasen.scb.se/pxweb/en/ssd/START__AM__AM0701/", dataset: "TAB6403" };
    case "jobtech":
      return { name: "Arbetsförmedlingen, Platsbanken", url: "https://data.arbetsformedlingen.se/annonser/", dataset: "Job ads, Data/IT" };
    case "scb_jobless":
      return { name: "Statistics Sweden (SCB)", url: "https://www.statistikdatabasen.scb.se/pxweb/en/ssd/START__AM__AM0401__AM0401N/", dataset: "TAB2923, Labour Force Survey" };
    case "af_notices":
      return { name: "Arbetsförmedlingen", url: "https://arbetsformedlingen.se/statistik/sok-statistik/tidigare-statistik-tidsserier", dataset: "Varsel, SNI 61 + 62-63" };
    case "defillama":
      return { name: "DefiLlama", url: spec.dataset === "tvl" ? "https://defillama.com/chains" : "https://defillama.com/stablecoins", dataset: spec.dataset };
    case "luxury_sales":
      return { ...INVESTOR_PAGES[spec.of], dataset: "Growth without currency effects" };
    case "luxury_basket":
      return { name: "Yahoo Finance", url: "https://stoxx.com/index/stxluxp/", dataset: "Calculated here from ten share prices" };
    case "ai_index":
      return { name: "Yahoo Finance", url: "https://finance.yahoo.com/", dataset: "Calculated here from share prices and share counts" };
    case "cpb_trade":
      return { name: "CPB World Trade Monitor", url: "https://www.cpb.nl/en/worldtrademonitor/latest", dataset: spec.code };
    case "pink_sheet":
      return { name: "World Bank, commodity prices", url: "https://www.worldbank.org/en/research/commodity-markets", dataset: `Pink Sheet, ${spec.column}` };
    case "bag_prices":
      return { name: "Pricing Culture", url: "https://pricingculture.com/index/CLTBBAGS", dataset: "Luxury Handbag Index (CLTBBAGS)" };
    case "brand_interest":
      return { name: "Wikimedia", url: "https://pageviews.wmcloud.org/?project=en.wikipedia.org&platform=all-access&agent=user&range=latest-90&pages=Herm%C3%A8s|Louis_Vuitton|Chanel|Gucci|Dior", dataset: "English, French and Japanese Wikipedia" };
    case "crypto_daily":
      return { name: "Coin Metrics, CoinGecko", url: "https://coinmetrics.io/community-network-data/", dataset: `${spec.asset.toUpperCase()} PriceUSD` };
  }
}

/** Cache key built only from provider fields, so labels don't duplicate downloads. */
export function rawKey(spec: SeriesSpec): string {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { provider, label, unit, freq, geography, transform, note, lag, from, fallback, ...rest } = spec;
  return `raw:${provider}:${JSON.stringify(rest)}`;
}

/** Year-over-year % change, matched on the exact calendar date one year earlier. */
function yoy(obs: Observation[]): Observation[] {
  const byDate = new Map(obs);
  const out: Observation[] = [];
  for (const [date, v] of obs) {
    const prev = byDate.get(`${Number(date.slice(0, 4)) - 1}${date.slice(4)}`);
    if (prev) out.push([date, Number(((v / prev - 1) * 100).toFixed(2))]);
  }
  return out;
}

function drawdown(obs: Observation[]): Observation[] {
  let peak = -Infinity;
  return obs.map(([date, v]) => {
    peak = Math.max(peak, v);
    return [date, Number(((v / peak - 1) * 100).toFixed(2))];
  });
}

/** Mean of each day and the six before it. Days are complete in the feeds that use this. */
function movingAverage7(obs: Observation[]): Observation[] {
  const out: Observation[] = [];
  let sum = 0;
  obs.forEach(([date, value], i) => {
    sum += value;
    if (i >= 7) sum -= obs[i - 7][1];
    if (i >= 6) out.push([date, Number((sum / 7).toFixed(1))]);
  });
  return out;
}

const POUNDS_IN_TONNE = 2204.62262;

export function applyTransform(spec: SeriesSpec, all: Observation[]): Observation[] {
  const obs = spec.from ? all.filter(([date]) => date >= spec.from!) : all;
  switch (spec.transform) {
    case "yoy":
      return yoy(obs);
    case "drawdown":
      return drawdown(obs);
    case "ma7":
      return movingAverage7(obs);
    case "tonne":
      return obs.map(([date, price]) => [date, Number((price * POUNDS_IN_TONNE).toFixed(1))]);
    default:
      return obs;
  }
}

/** Debt can pass 100% of GDP and trade 300%. Nothing in this hub reaches a thousand. */
const HIGHEST_SHARE = 1000;

/**
 * Publishers make mistakes too: the World Bank file gives world research spending
 * as 62 million percent of GDP for some years. Such a value is left out and the page says so.
 */
export function dropImpossible(unit: string, observations: Observation[]): { observations: Observation[]; dropped?: SeriesResult["dropped"] } {
  if (!unit.startsWith("% of ")) return { observations };
  const bad = observations.filter(([, v]) => Math.abs(v) > HIGHEST_SHARE);
  if (bad.length === 0) return { observations };
  return {
    observations: observations.filter(([, v]) => Math.abs(v) <= HIGHEST_SHARE),
    dropped: { count: bad.length, from: bad[0][0], to: bad[bad.length - 1][0] },
  };
}

export function presentSeries(
  spec: SeriesSpec,
  loaded: Observation[],
  meta: { fetchedAt: string; stale: boolean; error?: string; via?: ProviderSpec },
): SeriesResult {
  const { observations, dropped } = dropImpossible(spec.unit, loaded);
  const last = observations.at(-1);
  return {
    id: `${rawKey(spec)}:${spec.transform ?? ""}`,
    label: spec.label,
    unit: spec.unit,
    frequency: spec.freq,
    geography: spec.geography,
    source: sourceFor(spec),
    note: spec.note,
    observations,
    dropped,
    fetchedAt: meta.fetchedAt,
    stale: meta.stale,
    error: meta.error,
    via: meta.via ? sourceFor(meta.via) : undefined,
    lag: spec.lag,
    freshness: last ? freshnessOf(last[0], spec.freq, spec.lag) : undefined,
  };
}
