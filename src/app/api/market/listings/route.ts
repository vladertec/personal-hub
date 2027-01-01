import { NextResponse, type NextRequest } from "next/server";
import { isRegion } from "@/lib/regions";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { cacheHeaders, keep } from "@/lib/server/headers";
import { getListings } from "@/workspaces/world-statistics/services/listings";

// The answer takes seconds. The rest is for a slow exchange that finishes loading behind it.
export const maxDuration = 60;

/** GET /api/market/listings?region=us&top=300 — names and caps, no price history. Without `top` the whole list. */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
  const region = req.nextUrl.searchParams.get("region");
  if (!isRegion(region)) return NextResponse.json({ error: "Invalid region" }, { status: 400 });

  const fresh = req.nextUrl.searchParams.has("refresh");
  const top = Number(req.nextUrl.searchParams.get("top")) || Infinity;
  try {
    const body = await runWithFresh(fresh, () => getListings(region));
    // An incomplete list should be retried soon, not kept at the edge for a day.
    const headers = !fresh && (body.partial || !body.ranked) ? keep(20) : cacheHeaders(fresh, false, 86_400, 86_400);
    return NextResponse.json({ ...body, companies: body.companies.slice(0, top) }, { headers });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
