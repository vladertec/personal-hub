import { NextResponse, type NextRequest } from "next/server";
import { REGIONS } from "@/lib/regions";
import { refusal } from "@/lib/server/cron";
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
  for (const { id } of REGIONS) {
    const list = await getListings(id, true);
    counts[id] = list.companies.length;
  }
  return NextResponse.json({ ok: true, counts });
}
