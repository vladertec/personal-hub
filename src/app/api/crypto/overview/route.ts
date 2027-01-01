import { NextResponse, type NextRequest } from "next/server";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { getOverview } from "@/workspaces/crypto-intelligence/services/snapshot";
import { cacheHeaders } from "@/lib/server/headers";

export const maxDuration = 30;

/** GET /api/crypto/overview */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
  const fresh = req.nextUrl.searchParams.has("refresh");
  try {
    const body = await runWithFresh(fresh, () => getOverview());
    return NextResponse.json(body, { headers: cacheHeaders(fresh, body.stale, 60, 600) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
