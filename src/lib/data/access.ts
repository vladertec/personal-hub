import type { ProviderSpec } from "@/lib/server/providers/specs";

/**
 * Providers whose official API answers a page directly (Access-Control-Allow-Origin
 * was checked with a real request from a localhost and a vercel.app origin).
 *
 * The normal path is still the Next.js route: it shares one cached download
 * between everyone. The direct path is the backup for the day a publisher
 * refuses requests from the hosting provider's network. No API key is involved
 * in either path.
 */
const BROWSER = new Set<ProviderSpec["provider"]>(["worldbank", "eurostat", "ecb", "imf", "owid"]);

export function isBrowserProvider(provider: ProviderSpec["provider"]): boolean {
  return BROWSER.has(provider);
}

/** Where those requests go. The security policy of the pages lets the browser reach these addresses and no others. */
export const BROWSER_ORIGINS = ["https://api.imf.org", "https://api.worldbank.org", "https://data-api.ecb.europa.eu", "https://ec.europa.eu", "https://ourworldindata.org"];
