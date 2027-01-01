import { NextResponse, type NextRequest } from "next/server";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { isCryptoPeriod } from "@/workspaces/crypto-intelligence/domain/periods";
import { getSentiment } from "@/workspaces/crypto-intelligence/services/sentiment";
import { cacheHeaders } from "@/lib/server/headers";

export const maxDuration = 30;

/** GET /api/crypto/sentiment?period=3m */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
  const period = req.nextUrl.searchParams.get("period");
  if (!isCryptoPeriod(period)) return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  const fresh = req.nextUrl.searchParams.has("refresh");
  try {
    const body = await runWithFresh(fresh, () => getSentiment(period));
    return NextResponse.json(body, { headers: cacheHeaders(fresh, body.stale, 120, 600) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
