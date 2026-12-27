import "server-only";
import { HOUR } from "@/lib/server/cache";
import { ASSETS, type AssetId } from "../config/assets";
import { fetchCgChart, fetchCm, num } from "./feeds";
import { remember } from "./remember";

export interface DailyBar {
  t: string;
  price: number | null;
}

const SIX_HOURS = 6 * HOUR;

function dayOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Coin Metrics is the long daily history. Its free tier stops yesterday, so
 * CoinGecko's public chart adds today.
 */
async function buildAsset(id: AssetId): Promise<DailyBar[]> {
  const asset = ASSETS.find((a) => a.id === id)!;
  const rows = await fetchCm(asset.cm, "PriceUSD");
  const bars = new Map<string, DailyBar>();
  for (const row of rows) {
    const t = String(row.time ?? "").slice(0, 10);
    const price = num(row.PriceUSD);
    if (t && price != null) bars.set(t, { t, price });
  }
  const last = [...bars.keys()].sort().at(-1) ?? "";
  try {
    const chart = await fetchCgChart(asset.cg, "365");
    for (const [ms, value] of chart.prices ?? []) {
      const t = dayOf(ms);
      if (t > last && value != null) bars.set(t, { t, price: value });
    }
  } catch {
    // The Coin Metrics copy is still a complete daily history through its last day.
  }
  return [...bars.values()].sort((a, b) => (a.t < b.t ? -1 : 1));
}

export async function loadDaily(id: AssetId) {
  return remember(`crypto:daily:v4:${id}`, SIX_HOURS, () => buildAsset(id));
}

export function sliceDaily(bars: DailyBar[], fromDay: string): DailyBar[] {
  return bars.filter((b) => b.t >= fromDay);
}
