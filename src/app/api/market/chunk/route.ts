import { NextResponse, type NextRequest } from "next/server";
import { MARKET_PERIODS } from "@/lib/periods";
import type { PeriodId } from "@/lib/types";
import { runWithFresh } from "@/lib/server/cache";
import { locked } from "@/lib/server/door";
import { cacheHeaders } from "@/lib/server/headers";
import { priceSymbols } from "@/workspaces/world-statistics/services/market";

export const maxDuration = 30;
const MAX_SYMBOLS = 30;

/** GET /api/market/chunk?period=3m&symbols=AAPL,MSFT — at most 30 tickers. */
export async function GET(req: NextRequest) {
  const refused = await locked(req);
  if (refused) return refused;
  const p = req.nextUrl.searchParams;
  const period = p.get("period") as PeriodId;
  const symbols = [...new Set((p.get("symbols") ?? "").split(",").map((s) => s.trim()).filter(Boolean))];

  if (!MARKET_PERIODS.some((x) => x.id === period)) return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  if (symbols.length === 0 || symbols.length > MAX_SYMBOLS) return NextResponse.json({ error: "Invalid symbols" }, { status: 400 });
  if (symbols.some((s) => !/^[A-Z0-9][A-Z0-9.\-]{0,24}$/.test(s))) return NextResponse.json({ error: "Invalid symbols" }, { status: 400 });

  const fresh = p.has("refresh");
  try {
    const body = await runWithFresh(fresh, () => priceSymbols(symbols, period));
    if (body.failed === symbols.length) throw new Error("The price source did not answer");
    const degraded = body.stale || body.limited || body.missing.length > 0 || body.quotes.length === 0;
    return NextResponse.json(body, { headers: cacheHeaders(fresh, degraded, 900, 86_400) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
