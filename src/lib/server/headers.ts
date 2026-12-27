import "server-only";
import { refreshMs } from "@/lib/freshness";
import type { SeriesResult } from "@/lib/types";

/**
 * Edge caching follows the fastest series in the response. A response with a gap
 * or an old copy is kept for one minute only, so a recovery shows up quickly.
 */
export function responseHeaders(series: SeriesResult[], fresh: boolean): Record<string, string> {
  if (fresh) return { "Cache-Control": "no-store" };
  if (series.length === 0 || series.some((s) => s.error || s.stale)) return { "Cache-Control": "public, max-age=0, s-maxage=60" };
  const seconds = Math.round(Math.min(...series.map((s) => refreshMs(s.frequency))) / 4000);
  return { "Cache-Control": `public, max-age=0, must-revalidate, s-maxage=${seconds}, stale-while-revalidate=86400` };
}

/** The same rule for answers that are not series: `seconds` is how long a shared cache may keep a good one. */
export function cacheHeaders(fresh: boolean, stale: boolean, seconds: number): HeadersInit {
  if (fresh) return { "Cache-Control": "no-store" };
  if (stale) return { "Cache-Control": "public, s-maxage=60" };
  return { "Cache-Control": `public, max-age=0, must-revalidate, s-maxage=${seconds}, stale-while-revalidate=3600` };
}
