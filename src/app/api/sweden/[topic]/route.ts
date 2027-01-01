import { NextResponse, type NextRequest } from "next/server";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { cacheHeaders } from "@/lib/server/headers";
import { isArea, isSkill, isTrait, roleById } from "@/workspaces/sweden/config/ads";
import { getAds, getAiUse, getLatest, getOutlook, getPay, getTax, LAST_PAGE } from "@/workspaces/sweden/services/data";

export const maxDuration = 30;

/** Null when a parameter has a value nobody offers. Only known values are accepted, so the cache cannot be flooded. */
function loader(topic: string, query: URLSearchParams): (() => Promise<{ stale: boolean }>) | null {
  const area = query.get("area");
  switch (topic) {
    case "ads":
      return isArea(area) ? () => getAds(area) : null;
    case "latest": {
      const role = query.get("role");
      const trait = query.get("trait");
      const skill = query.get("skill");
      const page = Number(query.get("page") ?? 0);
      const known = isArea(area) && (!role || roleById(role)) && (!trait || isTrait(trait)) && (!skill || isSkill(skill));
      if (!known || !Number.isInteger(page) || page < 0 || page > LAST_PAGE) return null;
      return () => getLatest({ area, role: roleById(role)?.ssyk ?? null, trait: isTrait(trait) ? trait : null, skill: isSkill(skill) ? skill : null, page });
    }
    case "pay":
      return getPay;
    case "outlook":
      return getOutlook;
    case "tax":
      return getTax;
    case "ai-use":
      return getAiUse;
    default:
      return null;
  }
}

/** GET /api/sweden/ads?area=stockholm and the other topics of the Sweden tab */
export async function GET(req: NextRequest, { params }: { params: Promise<{ topic: string }> }) {
  const refused = await locked(req);
  if (refused) return refused;
  const query = req.nextUrl.searchParams;
  const load = loader((await params).topic, query);
  if (!load) return NextResponse.json({ error: "Unknown request" }, { status: 400 });
  const fresh = query.has("refresh");
  try {
    const body = await runWithFresh(fresh, load);
    return NextResponse.json(body, { headers: cacheHeaders(fresh, body.stale, 1800) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
