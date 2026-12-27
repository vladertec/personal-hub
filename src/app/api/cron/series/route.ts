import { NextResponse, type NextRequest } from "next/server";
import { loadPulse } from "@/features/pulse/server/pulse";
import { refusal } from "@/lib/server/cron";
import { resolveSeries } from "@/lib/server/series";
import { warmSeries } from "@/lib/server/warm";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Loads the slow sources and the sector verdicts once a day, before anyone opens a page. */
export async function GET(req: NextRequest) {
  const refused = refusal(req);
  if (refused) return refused;

  const results = await Promise.all(warmSeries().map(async ({ id, spec }) => [id, spec && (await resolveSeries(spec))] as const));
  const pulse = await loadPulse().then(() => true, () => false);
  const failed = results.filter(([, r]) => !r || r.error || r.stale).map(([id]) => id);
  return NextResponse.json({ ok: failed.length === 0 && pulse, loaded: results.length - failed.length, failed });
}
