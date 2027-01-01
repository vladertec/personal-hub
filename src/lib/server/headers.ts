import "server-only";
import { NextResponse } from "next/server";
import { refreshMs } from "@/lib/freshness";
import type { SeriesResult } from "@/lib/types";

const DAY = 86_400;

/**
 * Who may keep an answer. The browser and anything on the way to it ask every time. Vercel's own
 * edge keeps a copy for `seconds` and may give out an older one while it fetches the next: it
 * stands behind the door, so nobody gets that copy without a session.
 */
export function keep(seconds: number, older = 0): Record<string, string> {
  return {
    "Cache-Control": "private, max-age=0, must-revalidate",
    "Vercel-CDN-Cache-Control": `max-age=${seconds}${older ? `, stale-while-revalidate=${older}` : ""}`,
  };
}

/** An answer to the refresh button is nobody else's. A gap or an old copy is kept for a minute only, so a recovery shows up quickly. */
export function cacheHeaders(fresh: boolean, degraded: boolean, seconds: number, older = 3600): Record<string, string> {
  if (fresh) return { "Cache-Control": "no-store" };
  return degraded ? keep(60) : keep(seconds, older);
}

/** Edge caching follows the fastest series in the response. */
export function responseHeaders(series: SeriesResult[], fresh: boolean): Record<string, string> {
  const degraded = series.length === 0 || series.some((s) => s.error || s.stale);
  return cacheHeaders(fresh, degraded, degraded ? 60 : Math.round(Math.min(...series.map((s) => refreshMs(s.frequency))) / 4000), DAY);
}

/** No source and no older copy. What went wrong inside is for the log, not for the page. */
export function noAnswer(err: unknown): NextResponse {
  console.error(err instanceof Error ? err.message : String(err));
  return NextResponse.json({ error: "No source answers" }, { status: 502, headers: { "Cache-Control": "no-store" } });
}
