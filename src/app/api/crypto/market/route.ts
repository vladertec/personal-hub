import { NextResponse, type NextRequest } from "next/server";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { isCryptoPeriod } from "@/workspaces/crypto-intelligence/domain/periods";
import { getMarket } from "@/workspaces/crypto-intelligence/services/market";
import { cacheHeaders } from "@/lib/server/headers";

export const maxDuration = 30;

/** GET /api/crypto/market?period=1y&pad=200 */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
  const period = req.nextUrl.searchParams.get("period");
  if (!isCryptoPeriod(period)) return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  const rawPad = Number(req.nextUrl.searchParams.get("pad") ?? 0);
  const pad = Number.isFinite(rawPad) ? Math.min(260, Math.max(0, Math.floor(rawPad))) : 0;
  const fresh = req.nextUrl.searchParams.has("refresh");
  try {
    const body = await runWithFresh(fresh, () => getMarket({ period, pad }));
    return NextResponse.json(body, { headers: cacheHeaders(fresh, body.stale, 60, 600) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
