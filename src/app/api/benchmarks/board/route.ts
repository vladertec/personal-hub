import { NextResponse, type NextRequest } from "next/server";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { cacheHeaders } from "@/lib/server/headers";
import { getBoard } from "@/workspaces/benchmarks/services/board";

export const maxDuration = 60;

/** GET /api/benchmarks/board: models, results and sources for every page of the tab. */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
  const fresh = req.nextUrl.searchParams.has("refresh");
  try {
    const board = await runWithFresh(fresh, getBoard);
    return NextResponse.json(board, { headers: cacheHeaders(fresh, board.stale, 1800) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
