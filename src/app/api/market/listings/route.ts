import { NextResponse, type NextRequest } from "next/server";
import { isRegion } from "@/lib/regions";
import { runWithFresh } from "@/lib/server/cache";
import { getListings } from "@/workspaces/world-statistics/services/listings";

// The answer takes seconds. The rest is for a slow exchange that finishes loading behind it.
export const maxDuration = 60;
const CACHE = { "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=86400, stale-while-revalidate=86400" };
// An incomplete list should be retried soon, not kept at the edge for a day.
const SHORT = { "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=20" };

/** GET /api/market/listings?region=us&top=300 — names and caps, no price history. Without `top` the whole list. */
export async function GET(req: NextRequest) {
  const region = req.nextUrl.searchParams.get("region");
  if (!isRegion(region)) return NextResponse.json({ error: "Invalid region" }, { status: 400 });

  const fresh = req.nextUrl.searchParams.has("refresh");
  const top = Number(req.nextUrl.searchParams.get("top")) || Infinity;
  try {
    const body = await runWithFresh(fresh, () => getListings(region));
    const headers = fresh ? { "Cache-Control": "no-store" } : body.partial || !body.ranked ? SHORT : CACHE;
    return NextResponse.json({ ...body, companies: body.companies.slice(0, top) }, { headers });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
