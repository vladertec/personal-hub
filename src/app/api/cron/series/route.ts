import type { NextRequest } from "next/server";
import { loadPulse } from "@/features/pulse/server/pulse";
import { refusal, report } from "@/lib/server/cron";
import { resolveSeries, troubles } from "@/lib/server/series";
import { warmSeries } from "@/lib/server/warm";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Loads the slow sources and the sector verdicts once a day, before anyone opens a page. */
export async function GET(req: NextRequest) {
  const refused = refusal(req);
  if (refused) return refused;

  const results = await Promise.all(warmSeries().map(async ({ id, spec }) => [id, spec && (await resolveSeries(spec))] as const));
  const pulse = await loadPulse().then(() => true, () => false);
  const failed = results.filter(([, r]) => !r || r.error || r.stale).map(([id, r]) => `${id}${r?.observations.length ? ` ${r.observations.at(-1)![0]}` : ""}${r?.error ? `: ${r.error}` : ""}`);
  return report("series", { ok: failed.length === 0 && pulse, loaded: results.length - failed.length, failed, reasons: Object.fromEntries(troubles) });
}
