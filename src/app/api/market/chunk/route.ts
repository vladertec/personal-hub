import { NextResponse, type NextRequest } from "next/server";
import { MARKET_PERIODS } from "@/lib/periods";
import type { PeriodId } from "@/lib/types";
import { runWithFresh } from "@/lib/server/cache";
import { priceSymbols } from "@/workspaces/world-statistics/services/market";

export const maxDuration = 10;
const CACHE = { "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=900, stale-while-revalidate=86400" };
const SHORT = { "Cache-Control": "public, s-maxage=60" };
const MAX_SYMBOLS = 30;

/** GET /api/market/chunk?period=3m&symbols=AAPL,MSFT — at most 30 tickers. */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const period = p.get("period") as PeriodId;
  const symbols = [...new Set((p.get("symbols") ?? "").split(",").map((s) => s.trim()).filter(Boolean))];

  if (!MARKET_PERIODS.some((x) => x.id === period)) return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  if (symbols.length === 0 || symbols.length > MAX_SYMBOLS) return NextResponse.json({ error: "Invalid symbols" }, { status: 400 });
  if (symbols.some((s) => !/^[A-Z0-9][A-Z0-9.\-]{0,24}$/.test(s))) return NextResponse.json({ error: "Invalid symbols" }, { status: 400 });

  const fresh = p.has("refresh");
  try {
    const body = await runWithFresh(fresh, () => priceSymbols(symbols, period));
    const degraded = body.stale || body.limited || body.missing.length > 0 || body.quotes.length === 0;
    const headers = fresh ? { "Cache-Control": "no-store" } : degraded ? SHORT : CACHE;
    return NextResponse.json(body, { headers });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
