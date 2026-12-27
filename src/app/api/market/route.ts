import { NextResponse, type NextRequest } from "next/server";
import { MARKET_PERIODS } from "@/lib/periods";
import { isRegion } from "@/lib/regions";
import type { PeriodId } from "@/lib/types";
import { runWithFresh } from "@/lib/server/cache";
import { getAiCompanies } from "@/workspaces/world-statistics/services/market";

export const maxDuration = 10;
const CACHE = { "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=900, stale-while-revalidate=86400" };
const SHORT = { "Cache-Control": "public, s-maxage=60" };

/** GET /api/market?region=us&period=3m  -> the AI companies of a region with prices for one window */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const region = p.get("region");
  const period = p.get("period") as PeriodId;
  if (!isRegion(region)) return NextResponse.json({ error: "Invalid region" }, { status: 400 });
  if (!MARKET_PERIODS.some((x) => x.id === period)) return NextResponse.json({ error: "Invalid period" }, { status: 400 });

  // `refresh` is set only by the top-bar button. It is not part of the data identity.
  const fresh = p.has("refresh");
  try {
    const body = await runWithFresh(fresh, () => getAiCompanies(region, period));
    const degraded = body.stale || body.limited || body.missing.length > 0;
    return NextResponse.json(body, { headers: fresh ? { "Cache-Control": "no-store" } : degraded ? SHORT : CACHE });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
