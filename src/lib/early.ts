import { BUILD } from "./dataVersion";

/**
 * The questions each page asks first, when its address has no options. A small script in the page
 * sends them while the program is still loading, so the figures and the code arrive together.
 * The browser test fails when a page does not use what is asked here.
 */
const PULSE = "/api/pulse";
const BOARD = "/api/benchmarks/board";
const indicators = (...list: string[]) => [PULSE, ...list.map((x) => `/api/indicator?key=${x.replace(":", "&region=")}`)];

export const FIRST_REQUESTS: Record<string, string[]> = {
  "/world-statistics/overview": [PULSE],
  "/world-statistics/technology": indicators("ai_index:world", "ai_capability:world", "ai_investment:world", "ai_adoption:eu", "ev_share:world"),
  "/world-statistics/markets": indicators("stock_index:world", "market_mood:us", "vix:us", "drawdown:world", "dollar:us"),
  "/world-statistics/economy": indicators("cli:world", "gdp_growth:world", "growth_now:us", "sentiment:eu", "consumer_confidence:us"),
  "/world-statistics/jobs": indicators("job_market:us", "software_jobs:us", "jobless_claims:us", "wages:us", "swedish_vacancies:se"),
  "/world-statistics/prices": indicators("cpi:world", "policy_rate:world", "real_house_prices:world", "mortgage_rate:us", "bond_yield:us", "inflation_expectations:us"),
  "/world-statistics/risk": indicators("recession_outlook:us", "yield_curve:us", "credit_spreads:world", "gov_debt:world", "card_delinquency:us"),
  "/world-statistics/trade": indicators("world_trade:world", "gscpi:world", "chokepoints:world", "korea_exports:world", "oil:world", "natural_gas:world", "ffpi:world"),
  "/world-statistics/metals": indicators("gold:world", "metals:world").slice(1),
  "/world-statistics/geopolitics": indicators("gpr_daily:world", "trade_policy:us", "epu:world", "conflict_deaths:world", "gpr:world"),
  "/world-statistics/luxury": indicators("luxury_shares:world", "luxury_sales:world", "bag_prices:world", "luxury_interest:world"),
  "/crypto-intelligence/overview": [PULSE, "/api/crypto/overview", "/api/crypto/market?period=3m", "/api/crypto/global?period=3m"],
  "/crypto-intelligence/trend": ["/api/crypto/market?period=1y&pad=200"],
  "/crypto-intelligence/mood": ["/api/crypto/sentiment?period=1y", "/api/series?ids=crypto.stablecoins,crypto.tvl"],
  "/sweden/overview": ["/api/sweden/ads?area=stockholm", "/api/sweden/outlook", "/api/sweden/pay", "/api/series?ids=sweden.all_ads.stockholm", "/api/series?ids=sweden.unemployment.stockholm,sweden.unemployment.sweden,sweden.it_notices"],
  "/sweden/vacancies": ["/api/sweden/latest?area=stockholm", "/api/sweden/ads?area=stockholm"],
  "/sweden/pay": ["/api/sweden/pay", "/api/sweden/tax"],
  "/sweden/ai": ["/api/sweden/ads?area=stockholm", "/api/sweden/ai-use", "/api/series?ids=sweden.ai_ads.stockholm,sweden.ai_ads.sweden"],
  "/benchmarks/overview": [BOARD],
  "/benchmarks/compare": [BOARD],
  "/benchmarks/tests": [BOARD],
  "/benchmarks/progress": [BOARD],
  "/benchmarks/choose": [BOARD],
};

/** The stored copies belong to one version of the hub, and so does the list of what is still good. */
const GOOD_UNTIL = `ph.goodUntil:${BUILD}`;

/** Runs in the page before the program. What the browser still has a good copy of is not asked for. */
export const EARLY_SCRIPT = `(function(m){try{if(location.search)return;var l=m[location.pathname.replace(/^\\/(en|uk|ru)(?=\\/)/,"")]||[],g=JSON.parse(localStorage.getItem("${GOOD_UNTIL}")||"{}"),e=window.__early={};l.forEach(function(u){if(!(g[u]>Date.now()))e[u]=fetch(u,{signal:AbortSignal.timeout(65000)}).catch(function(){})})}catch(x){}})(${JSON.stringify(FIRST_REQUESTS)})`;

declare global {
  interface Window {
    __early?: Record<string, Promise<Response | undefined>>;
  }
}

const asked = new Set<string>();
/** Later than this the answer may be out of date, so the page asks again. */
const EARLY_FOR = 60_000;

/** The answer that is already on its way, once. */
export function takeEarly(url: string): Promise<Response | undefined> | undefined {
  const early = typeof window === "undefined" ? undefined : window.__early?.[url];
  if (!early) return undefined;
  delete window.__early![url];
  asked.add(url);
  return performance.now() < EARLY_FOR ? early : undefined;
}

/** Remembers for the next visit how long the stored answer is good. Only for the questions of the script above. */
export function noteGoodUntil(url: string, until: number) {
  try {
    const known = JSON.parse(localStorage.getItem(GOOD_UNTIL) ?? "{}") as Record<string, number>;
    if (!asked.has(url) && !(url in known)) return;
    if (!(url in known)) for (const key of Object.keys(localStorage)) if (key.startsWith("ph.goodUntil") && key !== GOOD_UNTIL) localStorage.removeItem(key);
    localStorage.setItem(GOOD_UNTIL, JSON.stringify({ ...known, [url]: until }));
  } catch {
    // Then the next visit asks once more than it had to.
  }
}

export function forgetGoodUntil() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("ph.goodUntil")) localStorage.removeItem(key);
  } catch {
    // Nothing was stored either.
  }
}
