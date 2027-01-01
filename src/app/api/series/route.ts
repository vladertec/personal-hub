import { NextResponse, type NextRequest } from "next/server";
import { allSeries, getSeriesEntry } from "@/lib/data/registry";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { responseHeaders } from "@/lib/server/headers";
import { resolveSeries } from "@/lib/server/series";
import type { SeriesBatchResponse, SeriesResult } from "@/lib/types";

export const maxDuration = 60;
const MAX_IDS = 8;

/**
 * GET /api/series?ids=gscpi.world,crypto.btc  -> named series, full resolution
 * GET /api/series?list                        -> every known id, for the scripts in /scripts
 */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
  const params = req.nextUrl.searchParams;
  if (params.has("list")) return NextResponse.json({ ids: allSeries().map((entry) => entry.id) });

  const ids = [...new Set((params.get("ids") ?? "").split(",").filter(Boolean))];
  if (ids.length === 0) return NextResponse.json({ error: "No series requested" }, { status: 400 });
  if (ids.length > MAX_IDS) return NextResponse.json({ error: `At most ${MAX_IDS} series` }, { status: 400 });

  const entries = ids.map(getSeriesEntry);
  const unknown = ids.filter((_, i) => !entries[i]);
  if (unknown.length > 0) return NextResponse.json({ error: `Unknown series ${unknown.join(", ")}` }, { status: 404 });

  const fresh = params.has("refresh");
  const results = await runWithFresh(fresh, () => Promise.all(entries.map((entry) => resolveSeries(entry!.spec))));
  const series: Record<string, SeriesResult> = Object.fromEntries(ids.map((id, i) => [id, results[i]]));
  const body: SeriesBatchResponse = { series, fetchedAt: new Date().toISOString() };
  return NextResponse.json(body, { headers: responseHeaders(results, fresh) });
}
