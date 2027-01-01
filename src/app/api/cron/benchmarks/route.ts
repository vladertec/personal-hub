import { NextResponse, type NextRequest } from "next/server";
import { runWithFresh } from "@/lib/server/cache";
import { refusal } from "@/lib/server/cron";
import { getBoard } from "@/workspaces/benchmarks/services/board";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

/** Reads all sources again before anyone opens a page. */
export async function GET(req: NextRequest) {
  const refused = refusal(req);
  if (refused) return refused;
  const board = await runWithFresh(true, getBoard);
  return NextResponse.json({ ok: true, models: board.models.length, failed: board.sources.filter((s) => s.error).map((s) => ({ id: s.id, error: s.error })) });
}
