import { NextResponse, type NextRequest } from "next/server";
import { responseHeaders } from "@/lib/server/headers";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { isRegion } from "@/lib/regions";
import { thinDaily } from "@/lib/data/thin";
import { resolveSeries } from "@/lib/server/series";
import type { IndicatorResponse } from "@/lib/types";
import { getIndicator, REGION_GAP } from "@/workspaces/world-statistics/config/indicators";

export const maxDuration = 60;

/**
 * GET /api/indicator?key=unemployment&region=eu  -> series for one region
 * GET /api/indicator?key=unemployment&compare=1  -> same-source series across regions
 */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const region = req.nextUrl.searchParams.get("region");
  const compare = req.nextUrl.searchParams.get("compare") === "1";

  const def = getIndicator(key);
  if (!def) return NextResponse.json({ error: `Unknown indicator ${key}` }, { status: 404 });
  if (!compare && !isRegion(region)) return NextResponse.json({ error: "Invalid region" }, { status: 400 });

  const specs = compare ? def.compare : def.regions[region as keyof typeof def.regions];
  if (!specs || specs.length === 0) {
    const body: IndicatorResponse = {
      key,
      region: compare ? "compare" : (region as IndicatorResponse["region"]),
      status: "unavailable",
      series: [],
      note: compare ? undefined : (def.unavailable?.[region as keyof typeof def.regions] ?? REGION_GAP),
    };
    return NextResponse.json(body);
  }

  const fresh = req.nextUrl.searchParams.has("refresh");
  const series = await runWithFresh(fresh, () => Promise.all(specs.map(async (spec) => thinDaily(await resolveSeries(spec)))));
  const body: IndicatorResponse = {
    key,
    region: compare ? "compare" : (region as IndicatorResponse["region"]),
    status: series.some((s) => s.observations.length > 0) ? "ok" : "error",
    series,
  };
  return NextResponse.json(body, { headers: responseHeaders(series, fresh) });
}
