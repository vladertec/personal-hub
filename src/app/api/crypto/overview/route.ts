import { NextResponse } from "next/server";
import { runWithFresh } from "@/lib/server/cache";
import { getOverview } from "@/workspaces/crypto-intelligence/services/snapshot";
import { cacheHeaders } from "@/lib/server/headers";

export const maxDuration = 10;

/** GET /api/crypto/overview */
export async function GET(req: Request) {
  const fresh = new URL(req.url).searchParams.has("refresh");
  try {
    const body = await runWithFresh(fresh, () => getOverview());
    return NextResponse.json(body, { headers: cacheHeaders(fresh, body.stale, 60) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
