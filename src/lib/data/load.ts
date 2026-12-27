import type { IndicatorResponse, RegionId, SeriesBatchResponse, SeriesResult } from "@/lib/types";
import type { SeriesSpec } from "@/lib/server/providers/specs";
import { getIndicator } from "@/workspaces/world-statistics/config/indicators";
import { isBrowserProvider } from "./access";
import { applyTransform, presentSeries } from "./present";
import { fetchPublicSeries } from "./publicSeries";
import { getSeriesEntry } from "./registry";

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
  try {
    const res = await fetch(requestUrl, { redirect: "manual", cache: opts?.fresh ? "no-store" : "default" });
    if (res.type === "opaqueredirect") return signInAgain();
    body = await res.json();
    if (!res.ok) throw new Error((body as { error?: string } | null)?.error ?? `HTTP ${res.status}`);
  } catch (error) {
    const rescued = await loadWithoutServer(url);
    if (rescued) return rescued;
    throw error;
  }

  if (url.startsWith("/api/indicator")) return repairIndicator(url, body as IndicatorResponse);
  if (url.startsWith("/api/series")) return repairBatch(body as SeriesBatchResponse);
  return body;
}

/**
 * The routes never redirect. Only the sign-in in front of a private deployment does, once the
 * session has ended: a reload takes the visitor there and back.
 */
function signInAgain(): Promise<never> {
  window.location.reload();
  return new Promise(() => undefined);
}

const needsRepair = (series: SeriesResult) => !!series.error || series.stale;

async function fromPublisher(spec: SeriesSpec | undefined): Promise<SeriesResult | null> {
  if (!spec || !isBrowserProvider(spec.provider)) return null;
  try {
    const observations = applyTransform(spec, await fetchPublicSeries(spec));
    if (observations.length === 0) return null;
    return presentSeries(spec, observations, { fetchedAt: new Date().toISOString(), stale: false });
  } catch {
    return null;
  }
}

function indicatorSpecs(url: string): SeriesSpec[] {
  const params = new URL(url, "http://localhost").searchParams;
  const def = getIndicator(params.get("key") ?? "");
  if (params.get("compare") === "1") return def?.compare ?? [];
  return def?.regions[params.get("region") as RegionId] ?? [];
}

async function repairIndicator(url: string, body: IndicatorResponse): Promise<IndicatorResponse> {
  if (!body.series.some(needsRepair)) return body;
  const specs = indicatorSpecs(url);
  const series = await Promise.all(body.series.map(async (s, i) => (needsRepair(s) ? ((await fromPublisher(specs[i])) ?? s) : s)));
  return { ...body, series, status: series.some((s) => s.observations.length > 0) ? "ok" : body.status };
}

async function repairBatch(body: SeriesBatchResponse): Promise<SeriesBatchResponse> {
  const entries = await Promise.all(
    Object.entries(body.series).map(async ([id, s]) => [id, needsRepair(s) ? ((await fromPublisher(getSeriesEntry(id)?.spec)) ?? s) : s] as const),
  );
  return { ...body, series: Object.fromEntries(entries) };
}

/** The route itself did not answer. Works only when every series can be read from the browser. */
async function loadWithoutServer(url: string): Promise<IndicatorResponse | null> {
  if (!url.startsWith("/api/indicator")) return null;
  const specs = indicatorSpecs(url);
  if (specs.length === 0) return null;
  const series = await Promise.all(specs.map(fromPublisher));
  if (series.some((s) => s === null)) return null;
  const params = new URL(url, "http://localhost").searchParams;
  return {
    key: params.get("key") ?? "",
    region: params.get("compare") === "1" ? "compare" : (params.get("region") as RegionId),
    status: "ok",
    series: series as SeriesResult[],
  };
}
