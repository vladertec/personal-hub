import "server-only";
import { after } from "next/server";
import { sheetRows } from "@/lib/server/workbook";
import type { ListingCompany, ListingsResponse, RegionId } from "@/lib/types";
import { fetchBytes, fetchJson, fetchText } from "@/lib/server/http";
import { cached, HOUR, runWithFresh } from "@/lib/server/cache";
import { capCurrency } from "@/lib/currency";
import { fetchFxToUsd, fetchYahooQuotes, fetchYahooSectors, isYahooLimitedError, type YahooQuote } from "@/lib/server/providers/yahoo";
import { parseCsv } from "@/lib/data/http";
import { fitsRegion, MARKET_COMPANIES } from "../config/universes";
import {
  cleanListedName,
  dedupeUsClasses,
  keepUsListing,
  mergeCompanies,
  nasdaqSector,
  nasdaqSymbol,
  preferListedName,
  yahooSector,
  nordicVenue,
  nordicYahoo,
  parseCount,
  parseUsd,
  szseSector,
  toUsCompany,
  withoutClass,
} from "./listingRules";

const DAY = 24 * HOUR;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36";

/**
 * Wider company lists for the markets page.
 * Each feed is a public file from the exchange (or Nasdaq.com's screener).
 * Germany, France, the Netherlands, Hong Kong, and Ukraine do not have a stable
 * keyless full list from here, so those markets stay on the hand-checked names.
 * A feed that returns far too few rows throws, so a bad parse is not cached for a day.
 */

interface FeedResult {
  companies: ListingCompany[];
  ok: boolean;
  stale: boolean;
}

/** Feeds that just failed, with the time to ask again. One dead exchange must not slow every visit. */
const pausedUntil = new Map<string, number>();
const PAUSE = 5 * 60_000;
/** How long a visitor waits for a list nobody has loaded yet. Shanghai alone needs 10 to 20 seconds. */
const PATIENCE = 5_000;

async function loadFeed(key: string, fetcher: () => Promise<ListingCompany[]>, patient: boolean): Promise<FeedResult> {
  const missing: FeedResult = { companies: [], ok: false, stale: false };
  if ((pausedUntil.get(key) ?? 0) > Date.now()) return missing;
  // `shared` keeps yesterday's copy available to a cold Vercel instance.
  // New companies do not appear within hours, so the refresh button renews the prices and keeps the lists.
  const loading = cached(key, DAY, fetcher, { shared: true, minAgeMs: 12 * HOUR }).then(
    (res): FeedResult => ({ companies: res.data, ok: true, stale: res.stale }),
    () => {
      pausedUntil.set(key, Date.now() + PAUSE);
      return missing;
    },
  );
  if (patient) return loading;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), PATIENCE);
  });
  const result = await Promise.race([loading, late]);
  clearTimeout(timer);
  if (result) return result;
  // The answer goes out without this list, and the download finishes behind it for the next request.
  after(() => loading.then(() => undefined));
  return missing;
}

interface ScreenerRow {
  symbol?: string;
  name?: string;
  marketCap?: string;
  country?: string;
  sector?: string;
}

/**
 * Nasdaq's screener covers all three US exchanges, and turns some hosting platforms away. A public repository keeps
 * a copy, up to a few weeks old. That is enough for the names and their order: prices and values come from Yahoo.
 */
async function screener(): Promise<ScreenerRow[]> {
  try {
    const json = await fetchJson<{ data?: { rows?: ScreenerRow[] } }>(
      "https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true",
      { headers: { "User-Agent": UA, Accept: "application/json" } },
    );
    if (json.data?.rows?.length) return json.data.rows;
  } catch {
    // The copy is asked next.
  }
  const copies = await Promise.all(["nasdaq", "nyse", "amex"].map((exchange) =>
    fetchJson<ScreenerRow[]>(`https://raw.githubusercontent.com/rreichel3/US-Stock-Symbols/main/${exchange}/${exchange}_full_tickers.json`, {}, 15_000)));
  return copies.flat();
}

async function fetchUs(): Promise<ListingCompany[]> {
  const rows = await screener();
  if (rows.length < 3000) throw new Error("US screener was too small");

  const parsed = [];
  for (const row of rows) {
    const name = row.name?.trim() ?? "";
    const symbol = row.symbol ? nasdaqSymbol(row.symbol) : null;
    if (!symbol || !name || !keepUsListing(name, row.country?.trim() ?? "")) continue;
    parsed.push({ symbol, name, cap: parseUsd(row.marketCap), sector: nasdaqSector(row.sector ?? "") });
  }
  const companies = dedupeUsClasses(parsed).map(toUsCompany);
  if (companies.length < 1500) throw new Error("US common-stock filter was too small");
  return companies;
}

interface NordicRow {
  fullName?: string;
  currency?: string;
  symbol?: string;
  sector?: string;
  isin?: string;
  volume?: string;
}

async function fetchNordicCategory(category: string): Promise<NordicRow[]> {
  const json = await fetchJson<{ data?: { instrumentListing?: { rows?: NordicRow[] } } }>(
    `https://api.nasdaq.com/api/nordic/screener/shares?category=${category}`,
    { headers: { "User-Agent": UA, Accept: "application/json" } },
  );
  return json.data?.instrumentListing?.rows ?? [];
}

async function fetchNordic(): Promise<ListingCompany[]> {
  const [main, firstNorth] = await Promise.all([fetchNordicCategory("MAIN_MARKET"), fetchNordicCategory("FIRST_NORTH")]);
  const rows = [...main, ...firstNorth];
  if (rows.length < 400) throw new Error("Nordic list was too small");

  // One line per company on a venue. The busier line stays; the other share class does not.
  const best = new Map<string, { company: ListingCompany; volume: number }>();
  for (const row of rows) {
    const venue = nordicVenue(row.isin ?? "", row.currency ?? "");
    const symbol = row.symbol && venue ? nordicYahoo(row.symbol, venue.suffix) : null;
    const name = row.fullName?.trim() ?? "";
    // Preferred lines (ALM-PREF) are not the company's ordinary share.
    if (!venue || !symbol || !name || symbol.includes("-PREF")) continue;
    const company: ListingCompany = {
      symbol,
      name,
      bucket: venue.bucket,
      country: venue.country,
      group: nasdaqSector(row.sector ?? ""),
      feedCapUsd: null,
    };
    const volume = parseCount(row.volume);
    const key = `${venue.country}:${venue.suffix}:${withoutClass(name.toLowerCase())}`;
    const prev = best.get(key);
    if (!prev || volume > prev.volume) best.set(key, { company, volume });
  }

  const companies = [...best.values()].map((entry) => entry.company);
  if (companies.length < 200) throw new Error("Nordic filter was too small");
  return companies;
}

interface SseRow {
  SECURITY_CODE_A?: string;
  ENGLISH_ABBR?: string;
  SECURITY_ABBR_A?: string;
}

async function fetchSseBoard(stockType: number): Promise<SseRow[]> {
  const json = await fetchJson<{ pageHelp?: { data?: SseRow[] } }>(
    `https://query.sse.com.cn/security/stock/getStockListData2.do?stockType=${stockType}&pageHelp.pageSize=5000&pageHelp.pageNo=1&pageHelp.beginPage=1&pageHelp.cacheSize=1&pageHelp.endPage=1`,
    { headers: { "User-Agent": UA, Accept: "application/json", Referer: "https://www.sse.com.cn/" } },
    45_000,
  );
  return json.pageHelp?.data ?? [];
}

function sseCompanies(rows: SseRow[], minimum: number): ListingCompany[] {
  const seen = new Set<string>();
  const companies: ListingCompany[] = [];
  for (const row of rows) {
    const digits = String(row.SECURITY_CODE_A ?? "").replace(/\D/g, "");
    if (!digits || digits.length > 6) continue;
    const code = digits.padStart(6, "0");
    const symbol = `${code}.SS`;
    if (seen.has(symbol)) continue;
    seen.add(symbol);
    const name = cleanListedName(row.ENGLISH_ABBR ?? "", row.SECURITY_ABBR_A ?? "");
    if (!name) continue;
    companies.push({ symbol, name, bucket: "cn", country: "CN", group: "other", feedCapUsd: null });
  }
  if (companies.length < minimum) throw new Error("Shanghai list was too small");
  return companies;
}

async function fetchShanghaiMain() {
  return sseCompanies(await fetchSseBoard(1), 800);
}

async function fetchShanghaiStar() {
  // STAR board codes start with 688.
  return sseCompanies(await fetchSseBoard(8), 200);
}

async function fetchShenzhen(): Promise<ListingCompany[]> {
  const file = await fetchBytes(
    "https://www.szse.cn/api/report/ShowReport?SHOWTYPE=xlsx&CATALOGID=1110&TABKEY=tab1",
    { headers: { "User-Agent": UA, Referer: "https://www.szse.cn/" } },
    45_000,
  );
  const rows = sheetRows<Record<string, string | number>>(file, 0, { defval: "" });

  const companies: ListingCompany[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const digits = String(row["A股代码"] ?? "").replace(/\D/g, "");
    if (!digits || digits.length > 6) continue;
    const code = digits.padStart(6, "0");
    const symbol = `${code}.SZ`;
    if (seen.has(symbol)) continue;
    seen.add(symbol);
    const name = cleanListedName(String(row["英文名称"] ?? ""), String(row["A股简称"] ?? ""));
    if (!name) continue;
    companies.push({
      symbol,
      name,
      bucket: "cn",
      country: "CN",
      group: szseSector(String(row["所属行业"] ?? "")),
      feedCapUsd: null,
    });
  }
  if (companies.length < 1000) throw new Error("Shenzhen list was too small");
  return companies;
}

/** Home market only. Oslo and the "global equity" board are not the EU list. */
const EURONEXT_VENUE: Record<string, { country: string; suffix: string }> = {
  "Euronext Paris": { country: "FR", suffix: ".PA" },
  "Euronext Growth Paris": { country: "FR", suffix: ".PA" },
  "Euronext Amsterdam": { country: "NL", suffix: ".AS" },
  "Euronext Brussels": { country: "BE", suffix: ".BR" },
  "Euronext Growth Brussels": { country: "BE", suffix: ".BR" },
  "Euronext Lisbon": { country: "PT", suffix: ".LS" },
  "Euronext Dublin": { country: "IE", suffix: ".IR" },
  "Euronext Growth Dublin": { country: "IE", suffix: ".IR" },
  "Euronext Milan": { country: "IT", suffix: ".MI" },
  "Euronext Growth Milan": { country: "IT", suffix: ".MI" },
};

async function fetchEuronext(): Promise<ListingCompany[]> {
  const text = await fetchText(
    "https://live.euronext.com/en/pd_es/data/stocks/download?mics=dm_all_stock&initialLetter=&fe_type=csv&fe_decimal_separator=.&fe_date_format=d%2Fm%2FY",
    { headers: { "User-Agent": UA, Accept: "text/csv" } },
    12_000,
  );
  const headerAt = text.indexOf("\nName;");
  const rows = parseCsv(headerAt >= 0 ? text.slice(headerAt + 1) : text, ";");

  // One line per company. The busier share class stays.
  const best = new Map<string, { company: ListingCompany; volume: number }>();
  for (const row of rows) {
    const venue = EURONEXT_VENUE[row.Market ?? ""];
    const isin = (row.ISIN ?? "").toUpperCase();
    if (!venue || !isin.startsWith(venue.country)) continue;
    const raw = (row.Symbol ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const name = (row.Name ?? "").trim();
    if (!raw || raw.length > 12 || !name) continue;
    const company: ListingCompany = {
      symbol: `${raw}${venue.suffix}`,
      name,
      bucket: "eu",
      country: venue.country,
      group: "other",
      feedCapUsd: null,
    };
    const key = `${venue.country}:${name.toLowerCase().replace(/\s+[a-c]$/i, "").trim()}`;
    const volume = parseCount(row.Volume);
    const prev = best.get(key);
    if (!prev || volume > prev.volume) best.set(key, { company, volume });
  }

  const companies = [...best.values()].map((entry) => entry.company);
  if (companies.length < 400) throw new Error("Euronext list was too small");
  return companies;
}

/**
 * A-share and H-share of the same company. Yahoo's market cap prices every share
 * at the A-share price, which overstates the company when the H shares are cheaper.
 * The pair is used only when the two share counts add up to that implied total.
 */
const AH_PAIRS: [string, string][] = [
  ["601939.SS", "0939.HK"], ["601398.SS", "1398.HK"], ["601288.SS", "1288.HK"], ["601988.SS", "3988.HK"],
  ["601328.SS", "3328.HK"], ["601658.SS", "1658.HK"], ["600036.SS", "3968.HK"], ["601318.SS", "2318.HK"],
  ["601628.SS", "2628.HK"], ["601601.SS", "2601.HK"], ["601336.SS", "1336.HK"], ["600016.SS", "1988.HK"],
  ["601998.SS", "0998.HK"], ["601857.SS", "0857.HK"], ["600028.SS", "0386.HK"], ["601088.SS", "1088.HK"],
  ["601898.SS", "1898.HK"], ["601899.SS", "2899.HK"], ["600941.SS", "0941.HK"], ["601728.SS", "0728.HK"],
  ["600050.SS", "0762.HK"], ["002594.SZ", "1211.HK"], ["300750.SZ", "3750.HK"], ["600030.SS", "6030.HK"],
];

const DUAL_NOTE = "Market cap counts A shares and H shares at each line's own price.";

interface RankFile {
  caps: Record<string, number>;
  names: Record<string, string>;
  notes: Record<string, string>;
}

function applyDualCaps(quotes: Record<string, YahooQuote>, fx: Record<string, number>, caps: Record<string, number>, notes: Record<string, string>) {
  for (const [aShare, hShare] of AH_PAIRS) {
    const a = quotes[aShare];
    const h = quotes[hShare];
    if (!a?.price || !a.sharesOutstanding || !a.marketCap || !h?.price || !h.sharesOutstanding) continue;
    const rateA = fx[a.currency];
    const rateH = fx[h.currency];
    if (!rateA || !rateH) continue;
    const implied = a.marketCap / a.price;
    const sum = a.sharesOutstanding + h.sharesOutstanding;
    if (!implied || Math.abs(sum - implied) / implied > 0.08) continue;
    caps[aShare] = a.sharesOutstanding * a.price * rateA + h.sharesOutstanding * h.price * rateH;
    notes[aShare] = DUAL_NOTE;
  }
}

/**
 * Exchange files from Shanghai, Shenzhen, Nordic, and Euronext have no market cap.
 * Yahoo's quote list gives one for ~200 tickers per request, so each group is ranked once a day.
 * Prices and returns still come from the per-chunk requests; this is only the order.
 */
async function rankCaps(group: string, symbols: string[]): Promise<{ file: RankFile; ok: boolean }> {
  const empty: RankFile = { caps: {}, names: {}, notes: {} };
  if (symbols.length === 0) return { file: empty, ok: true };
  try {
    // Ranked again when a whole exchange joins or leaves, not for each new listing.
    const res = await cached(`ranks:yahoo-caps:v4:${group}:${Math.round(symbols.length / 300)}`, DAY, async () => {
      const extra = AH_PAIRS.filter(([a]) => symbols.includes(a)).map(([, h]) => h);
      const quotes = await fetchYahooQuotes([...new Set([...symbols, ...extra])], 200);
      const fx = await fetchFxToUsd(Object.values(quotes).map((q) => q.currency));
      const caps: Record<string, number> = {};
      const names: Record<string, string> = {};
      const notes: Record<string, string> = {};
      for (const symbol of symbols) {
        const q = quotes[symbol];
        const rate = q ? fx[capCurrency(q.currency)] : undefined;
        if (q?.marketCap && rate) caps[symbol] = q.marketCap * rate;
        if (q?.longName) names[symbol] = q.longName;
      }
      applyDualCaps(quotes, fx, caps, notes);
      // A long tail of unquoted micros is normal. An empty answer is not.
      if (symbols.length > 20 && Object.keys(caps).length < Math.min(50, symbols.length / 5)) {
        throw new Error("Too few market caps to rank");
      }
      return { caps, names, notes } satisfies RankFile;
    });
    return { file: res.data, ok: true };
  } catch (err) {
    if (isYahooLimitedError(err)) return { file: empty, ok: false };
    return { file: empty, ok: false };
  }
}

function rankGroup(company: ListingCompany): "cn" | "eu" | "row" | null {
  if (company.feedCapUsd != null) return null;
  if (company.bucket === "us") return null;
  if (company.bucket === "cn") return "cn";
  if (company.bucket === "eu") return "eu";
  return "row";
}

/** Sectors for the largest names the exchange file left blank. Cached for a day. */
async function fillSectors(region: RegionId, symbols: string[]): Promise<Record<string, string>> {
  if (symbols.length === 0) return {};
  try {
    const res = await cached(`ranks:yahoo-sector:v1:${region}`, DAY, () => fetchYahooSectors(symbols));
    return res.data;
  } catch {
    return {};
  }
}

/** Every feed with the views it belongs to, so a silent Shanghai does not put a warning on the US page. */
const FEEDS: { key: string; load: () => Promise<ListingCompany[]>; regions: RegionId[] }[] = [
  { key: "feed:nasdaq-us:v3", load: fetchUs, regions: ["world", "us"] },
  { key: "feed:nordic:v3", load: fetchNordic, regions: ["world", "eu", "se"] },
  { key: "feed:euronext:v2", load: fetchEuronext, regions: ["world", "eu"] },
  { key: "feed:sse-main:v1", load: fetchShanghaiMain, regions: ["world", "cn"] },
  { key: "feed:sse-star:v1", load: fetchShanghaiStar, regions: ["world", "cn"] },
  { key: "feed:szse:v1", load: fetchShenzhen, regions: ["world", "cn"] },
];

/** `patient` waits for every exchange. The daily job uses it, a page view does not. */
export async function getListings(region: RegionId, patient = false): Promise<ListingsResponse> {
  const feeds = await Promise.all(FEEDS.map((feed) => loadFeed(feed.key, feed.load, patient)));

  const curated: ListingCompany[] = MARKET_COMPANIES.map((company) => ({ ...company, feedCapUsd: null }));
  const merged = mergeCompanies(curated, feeds.flatMap((feed) => feed.companies));

  const groups: Record<"cn" | "eu" | "row", string[]> = { cn: [], eu: [], row: [] };
  for (const company of merged) {
    const group = rankGroup(company);
    if (group) groups[group].push(company.symbol);
  }
  // Rank the whole group, even for a country view, so Worldwide reuses the same file.
  const needed = new Set<"cn" | "eu" | "row">();
  for (const company of merged) {
    if (!fitsRegion(company, region)) continue;
    const group = rankGroup(company);
    if (group) needed.add(group);
  }
  const ranks = await runWithFresh(false, () =>
    Promise.all([...needed].map(async (group) => [group, await rankCaps(group, groups[group])] as const)),
  );
  const byGroup = Object.fromEntries(ranks) as Partial<Record<"cn" | "eu" | "row", { file: RankFile; ok: boolean }>>;

  const decorated = merged
    .map((company) => {
      const group = company.bucket === "cn" ? "cn" : company.bucket === "eu" ? "eu" : company.bucket === "us" ? null : "row";
      const file = group ? byGroup[group]?.file : undefined;
      const feedCapUsd = company.feedCapUsd ?? file?.caps[company.symbol] ?? null;
      return {
        ...company,
        name: preferListedName(company.name, file?.names[company.symbol]),
        feedCapUsd,
        listingNote: company.listingNote ?? file?.notes[company.symbol],
      };
    })
    .sort((a, b) => (b.feedCapUsd ?? -1) - (a.feedCapUsd ?? -1) || a.symbol.localeCompare(b.symbol));

  const inRegion = decorated.filter((company) => fitsRegion(company, region));
  const sectorSymbols = inRegion.filter((company) => company.group === "other" && (company.feedCapUsd ?? 0) > 0).slice(0, 50).map((company) => company.symbol);
  const sectors = await runWithFresh(false, () => fillSectors(region, sectorSymbols));
  const companies = inRegion.map((company) => {
    const sector = yahooSector(sectors[company.symbol]);
    return company.group === "other" && sector ? { ...company, group: sector } : company;
  });

  const ranked = [...needed].every((group) => byGroup[group]?.ok !== false);

  return {
    region,
    companies,
    total: companies.length,
    fetchedAt: new Date().toISOString(),
    stale: feeds.some((feed, i) => feed.stale && FEEDS[i].regions.includes(region)),
    partial: feeds.some((feed, i) => !feed.ok && FEEDS[i].regions.includes(region)),
    ranked,
  };
}
