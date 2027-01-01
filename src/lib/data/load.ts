import type { IndicatorResponse, SeriesBatchResponse, SeriesResult } from "@/lib/types";
import { askedPause, growingPause } from "./http";
import { toLogin } from "@/lib/door";
import { takeEarly } from "@/lib/early";

const TRIES = 3;
/** Longer than the slowest route may take. */
const PATIENCE = 65_000;
/** A server that asks for a longer pause than this gets it: the page tries again later. */
const LONGEST_PAUSE = 8_000;
const PASSING = new Set([408, 425, 429, 500, 502, 503, 504]);

/** Up to three tries with a growing pause, for a lost connection and for answers that a second try can change. */
async function askServer(url: string, cache: RequestCache): Promise<Response> {
  const early = await takeEarly(url);
  if (early && !PASSING.has(early.status)) return early;
  for (let attempt = 0; ; attempt++) {
    const last = attempt === TRIES - 1;
    let pause = growingPause(attempt, 400);
    try {
      const res = await fetch(url, { cache, signal: AbortSignal.timeout(PATIENCE) });
      if (last || !PASSING.has(res.status)) return res;
      pause = Math.max(pause, askedPause(res.headers.get("retry-after")));
      if (pause > LONGEST_PAUSE) return res;
    } catch (error) {
      if (last || !navigator.onLine) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, pause));
  }
}

const ages = new WeakMap<object, number>();

/** How long ago the server made this answer. A copy kept near the reader says so in its `Age` header. */
export const ageOf = (body: unknown): number => (body && typeof body === "object" ? (ages.get(body) ?? 0) : 0);

/**
 * Loads one dashboard response.
 * The Next.js route answers first: it shares one cached download between all
 * visitors. Series it could not load are then requested from the publisher
 * straight from the browser, where that publisher allows it. A gap the browser
 * cannot fill stays a gap and says so.
 */
export async function fetchDashboard(url: string, opts?: { fresh?: boolean }): Promise<unknown> {
  const requestUrl = opts?.fresh ? `${url}${url.includes("?") ? "&" : "?"}refresh=${Date.now()}` : url;
  let body: unknown;
  let age = 0;
  try {
    const res = await askServer(requestUrl, opts?.fresh ? "no-store" : "default");
    if (res.status === 401) return toLogin();
    body = await res.json();
    age = (Number(res.headers.get("age")) || 0) * 1000;
    if (!res.ok) throw new Error((body as { error?: string } | null)?.error ?? `HTTP ${res.status}`);
  } catch (error) {
    const rescued = url.startsWith("/api/indicator") ? await import("./repair").then((m) => m.loadWithoutServer(url)).catch(() => null) : null;
    if (rescued) return rescued;
    throw error;
  }
  const answer = await repaired(url, body).catch(() => body);
  if (age && answer && typeof answer === "object") ages.set(answer, age);
  return answer;
}

const incomplete = (series: SeriesResult) => !!series.error || series.stale;

async function repaired(url: string, body: unknown): Promise<unknown> {
  if (url.startsWith("/api/indicator") && (body as IndicatorResponse).series.some(incomplete)) return (await import("./repair")).repairIndicator(url, body as IndicatorResponse);
  if (url.startsWith("/api/series") && Object.values((body as SeriesBatchResponse).series).some(incomplete)) return (await import("./repair")).repairBatch(body as SeriesBatchResponse);
  return body;
}
