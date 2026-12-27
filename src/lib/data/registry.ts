import type { SeriesSpec } from "@/lib/server/providers/specs";
import { ciss, eurostat, fred } from "@/workspaces/world-statistics/config/builders";
import { INDICATORS, UNEMPLOYMENT } from "@/workspaces/world-statistics/config/indicators";
import { LONDON_COPPER } from "@/workspaces/world-statistics/config/indicators.metals";

/** One series under a short, stable name, such as gscpi.world, real_house_prices.us.1 or crypto.btc. */
export interface SeriesEntry {
  id: string;
  spec: SeriesSpec;
}

const US = "United States";

/** Series that feed the sector verdicts and have no chart of their own. */
const BACKGROUND_SERIES: SeriesEntry[] = [
  { id: "market.sp500", spec: { provider: "yahoo", symbol: "^GSPC", label: "S&P 500", unit: "index points", freq: "D", geography: US } },
  { id: "market.semis", spec: { provider: "yahoo", symbol: "^SOX", label: "PHLX Semiconductor Index", unit: "index points", freq: "D", geography: US } },
  { id: "unemployment.us", spec: UNEMPLOYMENT.us },
  { id: "unemployment.eu", spec: UNEMPLOYMENT.eu },
  { id: "unemployment.se", spec: UNEMPLOYMENT.se },
  { id: "industrial_production.us", spec: fred("INDPRO", "Industrial production index, y/y", "% y/y", "M", US, { transform: "yoy" }) },
  { id: "industrial_production.eu", spec: eurostat("sts_inpr_m", { indic_bt: "PRD", nace_r2: "B-D", s_adj: "CA", unit: "PCH_SM" }, "Industrial production (B–D), y/y", "% y/y", "M") },
  { id: "retail_sales.us", spec: fred("RSAFS", "Retail & food services sales (nominal), y/y", "% y/y", "M", US, { transform: "yoy" }) },
  { id: "capital_goods.us", spec: fred("NEWORDER", "Nondefense capital goods excluding aircraft, y/y", "% y/y", "M", US, { transform: "yoy", lag: 27 }) },
  { id: "sahm.us", spec: fred("SAHMREALTIME", "Real-time Sahm Rule indicator", "pp", "M", US) },
  { id: "job_openings.us", spec: fred("JTSJOR", "Job openings rate (JOLTS)", "% of jobs", "M", US, { lag: 38 }) },
  { id: "temp_help.us", spec: fred("TEMPHELPS", "Temporary help services employment", "thousand jobs", "M", US, { lag: 7 }) },
  { id: "housing_starts.us", spec: fred("PERMIT", "Building permits", "thousand homes, yearly pace", "M", US, { lag: 20 }) },
  { id: "lending_standards.us", spec: fred("DRTSCILM", "Loans to large and middle-market firms", "net % of banks tightening", "Q", US, { lag: -45 }) },
  { id: "financial_stress.us", spec: fred("NFCI", "Chicago Fed NFCI", "index, 0 = average", "W", US) },
  { id: "financial_stress.eu", spec: { ...ciss("U2", "Euro area (CISS)"), note: "Euro area — not all EU-27." } },
  { id: "news_mood.us", spec: { provider: "sf_news", label: "Daily News Sentiment Index", unit: "index, 0 = usual tone", freq: "D", geography: US, lag: 9 } },
  { id: "copper_london.world", spec: LONDON_COPPER },
  { id: "electricity_demand.world", spec: { provider: "ember_power", area: "World", label: "Monthly demand, y/y", unit: "% y/y", freq: "M", geography: "World", transform: "yoy", lag: 60 } },
];

const coin = (asset: "btc" | "eth", name: string): SeriesEntry => ({
  id: `crypto.${asset}`,
  spec: { provider: "crypto_daily", asset, label: `${name} price`, unit: "USD", freq: "D", geography: "World", lag: 1 },
});

const CRYPTO_SERIES: SeriesEntry[] = [
  coin("btc", "Bitcoin"),
  coin("eth", "Ethereum"),
  { id: "crypto.stablecoins", spec: { provider: "defillama", dataset: "stablecoins", label: "Stablecoins in circulation", unit: "USD billion", freq: "D", geography: "World", lag: 1 } },
  { id: "crypto.tvl", spec: { provider: "defillama", dataset: "tvl", label: "Total value locked in DeFi", unit: "USD billion", freq: "D", geography: "World", lag: 1 } },
];

type AdMeasure = Extract<SeriesSpec, { provider: "jobtech" }>["measure"];

const jobAds = (area: "stockholm" | "sweden", measure: AdMeasure, label: string): SeriesEntry => ({
  id: `sweden.${measure}_ads.${area}`,
  spec: {
    provider: "jobtech", area, measure, label, freq: "M", lag: 3,
    unit: measure === "all" || measure === "developers" ? "ads per month" : "% of IT ads",
    geography: area === "sweden" ? "Sweden" : "Stockholm County",
  },
});

/** The labour market of the Sweden tab. */
const SWEDEN_SERIES: SeriesEntry[] = [
  ...(["stockholm", "sweden"] as const).flatMap((area) => [
    jobAds(area, "all", "New IT job ads"),
    jobAds(area, "developers", "New ads for software developers"),
    jobAds(area, "ai", "IT ads that mention AI"),
    jobAds(area, "senior", "IT ads that ask for a senior"),
    jobAds(area, "junior", "IT ads that ask for a junior"),
  ]),
  {
    id: "sweden.unemployment.stockholm",
    spec: { provider: "scb_jobless", region: "01", label: "Unemployment rate, ages 15-74", unit: "% of labour force", freq: "Q", geography: "Stockholm County", lag: 20, note: "Not adjusted for the season. A survey: for the county, about one point either way is chance." },
  },
  {
    id: "sweden.unemployment.sweden",
    spec: { provider: "scb_jobless", region: "00", label: "Unemployment rate, ages 15-74", unit: "% of labour force", freq: "Q", geography: "Sweden", lag: 20, note: "Not adjusted for the season." },
  },
  {
    id: "sweden.it_notices",
    spec: { provider: "af_notices", label: "People given notice, IT and telecom", unit: "people per month", freq: "M", geography: "Sweden", lag: 12, note: "Employers have to report planned redundancies. Not everyone who is on the list loses the job." },
  },
];

const WORLD_SERIES: SeriesEntry[] = INDICATORS.flatMap(({ key, regions }) =>
  Object.entries(regions).flatMap(([region, specs]) => specs.map((spec, i) => ({ id: i === 0 ? `${key}.${region}` : `${key}.${region}.${i}`, spec }))),
);

const ENTRIES = new Map([...WORLD_SERIES, ...BACKGROUND_SERIES, ...CRYPTO_SERIES, ...SWEDEN_SERIES].map((entry) => [entry.id, entry]));

export function getSeriesEntry(id: string): SeriesEntry | undefined {
  return ENTRIES.get(id);
}

export function allSeries(): SeriesEntry[] {
  return [...ENTRIES.values()];
}
