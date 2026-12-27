import { NextResponse, type NextRequest } from "next/server";
import { loadPulse } from "@/features/pulse/server/pulse";
import { runWithFresh } from "@/lib/server/cache";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Sector verdicts, warnings and leading signs, calculated from the hub's own series. */
export async function GET(req: NextRequest) {
  const fresh = req.nextUrl.searchParams.has("refresh");
  try {
    const { data, stale } = await runWithFresh(fresh, loadPulse);
    return NextResponse.json({ ...data, stale }, { headers: { "Cache-Control": fresh ? "no-store" : `public, max-age=0, must-revalidate, s-maxage=${stale ? 60 : 1800}, stale-while-revalidate=86400` } });
  } catch (error) {
    console.error("Pulse:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Data sources did not answer" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
