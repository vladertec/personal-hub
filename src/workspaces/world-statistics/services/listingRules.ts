import type { ListingCompany, MarketSector } from "@/lib/types";

/**
 * Pure helpers for the exchange files.
 * They do not fetch anything, so the rules can be read on their own.
 */

const EXCLUDED = [
  /\bwarrants?\b/i,
  /\brights?\b/i,
  /\bunits?\b/i,
  /\bpreferred\b/i,
  /\bpreference\b/i,
  /\bdebentures?\b/i,
  /\bnotes\b/i,
  /\betf\b/i,
  /\bfund\b/i,
  /\bacquisition\b/i,
  /\bblank check\b/i,
  /\bdepositary\b/i,
  /\bdepository\b/i,
  /\bads\b/i,
  /\badr\b/i,
  /\bregistry shares\b/i,
  /\b(zones|bonds|strats|pfd)\b/i,
  // "4.875% Series Due September 1 2066"
  /\d%/,
];

/** Swedish and Finnish companies name their share classes at the end: SEB A and SEB C, Stora Enso A and R. */
export const withoutClass = (name: string) => name.replace(/\s+[a-dr]$/i, "").trim();

export function parseUsd(raw: unknown): number | null {
  const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw : "";
  const n = Number(text.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseCount(raw: unknown): number {
  const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw : "";
  const n = Number(text.replace(/[,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** "Apple Inc. Common Stock" → "apple", so two share classes can be compared. */
export function looseName(name: string): string {
  let s = withoutClass(name.toLowerCase());
  for (let i = 0; i < 3; i++) {
    s = s.replace(/[,.]?\s*(inc|incorporated|corp|corporation|ltd|limited|plc|oyj|ab|sa|nv|ag|co|company|group|holding|holdings)\.?$/i, "").trim();
  }
  return s.replace(/[^a-z0-9\u00c0-\u024f\u0400-\u04ff\u4e00-\u9fff]+/g, " ").trim();
}

function issuerKey(name: string): string {
  const stripped = name
    .replace(/\b(class|series)\s+[a-z]\b/gi, "")
    .replace(/\bnon-voting\b/gi, "")
    .replace(/\b(common stock|common shares|ordinary shares|capital stock|ordinary share)\b/gi, "");
  return looseName(stripped);
}

/** Drop the boilerplate share-class words. The ticker still identifies the line. */
export function shortUsName(name: string): string {
  return name
    .replace(/\s+(class|series)\s+[a-z]\b/i, "")
    .replace(/\s+(common stock|common shares|ordinary shares|capital stock).*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function nasdaqSymbol(raw: string): string | null {
  const symbol = raw.trim().toUpperCase().replace(/\//g, "-");
  if (!/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)) return null;
  return symbol;
}

/**
 * Nasdaq.com does not publish a country of domicile.
 * A name that reads as a US common stock stays in the USA view.
 * Depositary receipts and other foreign share wording are skipped:
 * putting them in "USA" would be wrong, and inventing a country would be wrong too.
 */
export function keepUsCommonStock(name: string): boolean {
  if (EXCLUDED.some((re) => re.test(name))) return false;
  const n = name.toLowerCase();
  if (/ordinary shares|common shares/.test(n)) return false;
  if (/common stock|capital stock/.test(n)) return true;
  if (/\b(ltd|limited|n\.v\.?|plc|\bag\b|\bab\b)\b/.test(n)) return false;
  if (/\b(inc|incorporated|corp|corporation|company)\b/.test(n)) return true;
  return false;
}

/**
 * Nasdaq's `country` is the issuer's home country. A known foreign issuer (HSBC, Toyota) is not a US company.
 * When the field is empty, the name rule above is the fallback.
 */
export function keepUsListing(name: string, country: string): boolean {
  if (country === "United States") return !EXCLUDED.some((re) => re.test(name));
  if (country === "") return keepUsCommonStock(name);
  return false;
}

interface UsRow {
  symbol: string;
  name: string;
  cap: number | null;
  sector: MarketSector;
}

function preferUs(a: UsRow, b: UsRow): UsRow {
  const score = (row: UsRow) => {
    const n = row.name.toLowerCase();
    let s = 0;
    if (n.includes("common stock")) s += 4;
    if (!row.symbol.includes("-")) s += 1;
    if (/(^|-)B$/.test(row.symbol)) s += 1;
    return s;
  };
  const as = score(a);
  const bs = score(b);
  if (as !== bs) return as > bs ? a : b;
  return a.symbol.length <= b.symbol.length ? a : b;
}

function sameCompanyCap(a: number | null, b: number | null): boolean {
  const x = a ?? 0;
  const y = b ?? 0;
  // A second class with no cap is not a different firm.
  if (x === 0 || y === 0) return true;
  return Math.abs(x - y) / Math.max(x, y) < 0.15;
}

/**
 * Alphabet's two tickers both report nearly the whole company cap.
 * Keeping both would draw the company twice. When the caps disagree by a lot,
 * both lines stay — they are not the same block of shares.
 */
export function dedupeUsClasses(rows: UsRow[]): UsRow[] {
  const groups = new Map<string, UsRow[]>();
  for (const row of rows) {
    const key = issuerKey(row.name);
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const kept: UsRow[] = [];
  for (const list of groups.values()) {
    const chosen: UsRow[] = [];
    const ranked = [...list].sort((a, b) => (b.cap ?? 0) - (a.cap ?? 0));
    for (const row of ranked) {
      const dup = chosen.find((other) => sameCompanyCap(other.cap, row.cap));
      if (!dup) {
        chosen.push(row);
        continue;
      }
      const winner = preferUs(row, dup);
      const loser = winner === row ? dup : row;
      if ((winner.cap ?? 0) === 0 && (loser.cap ?? 0) > 0) continue;
      if (winner === row) chosen[chosen.indexOf(dup)] = row;
    }
    kept.push(...chosen);
  }
  return kept;
}

export function toUsCompany(row: UsRow): ListingCompany {
  return {
    symbol: row.symbol,
    name: shortUsName(row.name) || row.symbol,
    bucket: "us",
    country: "US",
    group: row.sector,
    feedCapUsd: row.cap,
  };
}

/** Currency must match the ISIN country. A Swedish line of a Swiss company is a cross-listing, so it is left out. */
const NORDIC_VENUE: Record<string, { currency: string; suffix: string; bucket: "eu" | "row" }> = {
  SE: { currency: "SEK", suffix: ".ST", bucket: "eu" },
  DK: { currency: "DKK", suffix: ".CO", bucket: "eu" },
  FI: { currency: "EUR", suffix: ".HE", bucket: "eu" },
  IS: { currency: "ISK", suffix: ".IC", bucket: "row" },
};

export function nordicYahoo(display: string, suffix: string): string | null {
  const ticker = display.trim().toUpperCase().replace(/\s+/g, "-").replace(/[^A-Z0-9-]/g, "");
  if (!/^[A-Z0-9][A-Z0-9-]{0,14}$/.test(ticker)) return null;
  return `${ticker}${suffix}`;
}

export function nordicVenue(isin: string, currency: string): { country: string; suffix: string; bucket: "eu" | "row" } | null {
  const country = isin.slice(0, 2).toUpperCase();
  const venue = NORDIC_VENUE[country];
  if (!venue || venue.currency !== currency) return null;
  return { country, suffix: venue.suffix, bucket: venue.bucket };
}

/** Sector names used by both Nasdaq feeds (US screener and Nordic). */
const NASDAQ_SECTOR: Record<string, MarketSector> = {
  Technology: "technology",
  Industrials: "industrials",
  "Health Care": "healthcare",
  "Consumer Staples": "consumer",
  "Consumer Discretionary": "consumer",
  Finance: "financials",
  Financials: "financials",
  Energy: "energy",
  Utilities: "utilities",
  "Basic Materials": "materials",
  Materials: "materials",
  Telecommunications: "communications",
  "Communication Services": "communications",
  "Real Estate": "realestate",
};

export function nasdaqSector(raw: string): MarketSector {
  return NASDAQ_SECTOR[raw] ?? "other";
}

/** Yahoo's profile uses a few names the exchange files do not. Unknown stays unset. */
const YAHOO_EXTRA_SECTOR: Record<string, MarketSector> = {
  "Financial Services": "financials",
  Healthcare: "healthcare",
  "Consumer Cyclical": "consumer",
  "Consumer Defensive": "consumer",
};

export function yahooSector(raw: string | undefined): MarketSector | null {
  if (!raw) return null;
  return YAHOO_EXTRA_SECTOR[raw] ?? NASDAQ_SECTOR[raw] ?? null;
}

/** Use Yahoo's English name when the exchange sent Chinese characters or an all-caps shout. */
export function preferListedName(current: string, yahoo?: string): string {
  const next = yahoo?.trim();
  if (!next || next.length < 2) return current;
  if (/[\u3400-\u9fff]/.test(current)) return next;
  const letters = current.replace(/[^A-Za-z]/g, "");
  if (letters.length > 8 && current === current.toUpperCase()) return next;
  return current;
}

/**
 * Shenzhen publishes a one-letter industry from the official Chinese classification.
 * Manufacturing ("C") is most of the list and mixes many businesses, so it stays unclassified.
 */
const SZSE_SECTOR: Record<string, MarketSector> = {
  J: "financials",
  K: "realestate",
  I: "technology",
  D: "utilities",
  Q: "healthcare",
  F: "consumer",
  H: "consumer",
  E: "industrials",
  G: "industrials",
};

export function szseSector(raw: string): MarketSector {
  const letter = raw.trim().charAt(0).toUpperCase();
  return SZSE_SECTOR[letter] ?? "other";
}

export function cleanListedName(english: string, fallback: string): string {
  const en = english.replace(/\s+/g, " ").trim();
  if (en && en !== "-" && en !== "--") return en;
  return fallback.replace(/\s+/g, " ").trim();
}

/** Hand-checked companies win on name and sector. A feed only fills the cap, or adds a new ticker. */
export function mergeCompanies(curated: ListingCompany[], extra: ListingCompany[]): ListingCompany[] {
  const bySymbol = new Map<string, ListingCompany>();
  const byLoose = new Set<string>();
  for (const company of curated) {
    bySymbol.set(company.symbol, { ...company });
    const loose = looseName(company.name);
    if (loose.length >= 4) byLoose.add(`${company.country}:${loose}`);
  }

  for (const company of extra) {
    const existing = bySymbol.get(company.symbol);
    if (existing) {
      existing.feedCapUsd = company.feedCapUsd ?? existing.feedCapUsd;
      continue;
    }
    const loose = looseName(company.name);
    if (loose.length >= 4 && byLoose.has(`${company.country}:${loose}`)) continue;
    bySymbol.set(company.symbol, company);
    if (loose.length >= 4) byLoose.add(`${company.country}:${loose}`);
  }

  return [...bySymbol.values()].sort((a, b) => (b.feedCapUsd ?? -1) - (a.feedCapUsd ?? -1) || a.symbol.localeCompare(b.symbol));
}
