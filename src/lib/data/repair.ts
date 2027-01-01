/* Loaded only when the server could not deliver a series: it brings the whole list of sources with it. */
import type { IndicatorResponse, RegionId, SeriesBatchResponse, SeriesResult } from "@/lib/types";
import type { SeriesSpec } from "@/lib/server/providers/specs";
import { getIndicator } from "@/workspaces/world-statistics/config/indicators";
import { isBrowserProvider } from "./access";
import { soundObservations } from "./check";
import { applyTransform, presentSeries } from "./present";
import { fetchPublicSeries } from "./publicSeries";
import { getSeriesEntry } from "./registry";

const needsRepair = (series: SeriesResult) => !!series.error || series.stale;

async function fromPublisher(spec: SeriesSpec | undefined): Promise<SeriesResult | null> {
  if (!spec || !isBrowserProvider(spec.provider)) return null;
  try {
    const observations = applyTransform(spec, soundObservations(await fetchPublicSeries(spec)));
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

export async function repairIndicator(url: string, body: IndicatorResponse): Promise<IndicatorResponse> {
  const specs = indicatorSpecs(url);
  const series = await Promise.all(body.series.map(async (s, i) => (needsRepair(s) ? ((await fromPublisher(specs[i])) ?? s) : s)));
  return { ...body, series, status: series.some((s) => s.observations.length > 0) ? "ok" : body.status };
}

export async function repairBatch(body: SeriesBatchResponse): Promise<SeriesBatchResponse> {
  const entries = await Promise.all(
    Object.entries(body.series).map(async ([id, s]) => [id, needsRepair(s) ? ((await fromPublisher(getSeriesEntry(id)?.spec)) ?? s) : s] as const),
  );
  return { ...body, series: Object.fromEntries(entries) };
}

/** The route itself did not answer. Works only when every series can be read from the browser. */
export async function loadWithoutServer(url: string): Promise<IndicatorResponse | null> {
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
