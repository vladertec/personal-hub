import { NextResponse, type NextRequest } from "next/server";
import { MARKET_PERIODS } from "@/lib/periods";
import { isRegion } from "@/lib/regions";
import type { PeriodId } from "@/lib/types";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { cacheHeaders } from "@/lib/server/headers";
import { getAiCompanies } from "@/workspaces/world-statistics/services/market";

export const maxDuration = 30;

/** GET /api/market?region=us&period=3m  -> the AI companies of a region with prices for one window */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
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
    return NextResponse.json(body, { headers: cacheHeaders(fresh, degraded, 900, 86_400) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
