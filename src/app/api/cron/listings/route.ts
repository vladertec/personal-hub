import type { NextRequest } from "next/server";
import { REGIONS } from "@/lib/regions";
import { refusal, report } from "@/lib/server/cron";
import { getListings } from "@/workspaces/world-statistics/services/listings";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Warms the exchange lists and the daily market-cap ranking.
 * Vercel calls this on the schedule in vercel.json, with CRON_SECRET as proof.
 */
export async function GET(req: NextRequest) {
  const refused = refusal(req);
  if (refused) return refused;

  const counts: Record<string, number> = {};
  const failed: string[] = [];
  for (const { id } of REGIONS) {
    try {
      counts[id] = (await getListings(id, true)).companies.length;
    } catch (error) {
      // One exchange that does not answer must not cost the others their list.
      failed.push(`${id}: ${error instanceof Error ? error.message : error}`);
    }
  }
  return report("listings", { ok: failed.length === 0, counts, failed });
}
