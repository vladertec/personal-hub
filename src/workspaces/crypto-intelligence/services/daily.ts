import "server-only";
import { soundObservations } from "@/lib/data/check";
import { HOUR, type Cached } from "@/lib/server/cache";
import type { Observation } from "@/lib/types";
import { ASSETS, type AssetDef, type AssetId } from "../config/assets";
import { fetchCgChart, fetchCm, fetchKlines, num } from "./feeds";
import { remember, rememberShort } from "./remember";

export interface DailyBar {
  t: string;
  price: number | null;
}

const DAY = 24 * HOUR;
/** Binance's first day. */
const BINANCE_FROM = Date.UTC(2017, 7, 17);

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** CoinGecko's daily price is taken at midnight, which is the close of the day before. Its last one is the price of this moment. */
export const closedDay = (ms: number) => dayOf(ms % DAY < HOUR / 2 ? ms - HOUR : ms);

/** Coin Metrics is the long daily history. Its free tier stops yesterday. */
const history = (asset: AssetDef) =>
  remember(`crypto:cm:v5:${asset.id}`, 6 * HOUR, async () => {
    const rows = (await fetchCm(asset.cm, "PriceUSD")).flatMap((row): Observation[] => {
      const price = num(row.PriceUSD);
      return row.time && price != null ? [[String(row.time).slice(0, 10), price]] : [];
    });
    if (rows.length < 1000) throw new Error("Coin Metrics sent no history");
    return rows;
  }, soundObservations);

/** The last year from CoinGecko, or from Binance when CoinGecko is out of reach. */
const lastYear = (asset: AssetDef) =>
  rememberShort(`crypto:year:v2:${asset.id}`, HOUR, async (): Promise<Observation[]> => {
    try {
      const { prices } = await fetchCgChart(asset.cg, "365");
      const rows = prices.filter(([, value]) => value != null).map(([ms, value]): Observation => [closedDay(ms), value]);
      if (rows.length > 300) return rows;
    } catch {
      // Binance is asked next.
    }
    return binanceDays(asset, Date.now() - 365 * DAY);
  }, soundObservations);

async function binanceDays(asset: AssetDef, from: number): Promise<Observation[]> {
  const rows = (await fetchKlines(asset.binance, "1d", from, Date.now())).map((bar): Observation => [bar.t, bar.c]);
  if (rows.length === 0) throw new Error("Binance sent no days");
  return rows;
}

/** One source may fail and the line stays whole: the long history has its own copy, and the last year has two sources. */
export async function loadDaily(id: AssetId): Promise<Cached<DailyBar[]>> {
  const asset = ASSETS.find((a) => a.id === id)!;
  const [long, year] = await Promise.all([
    history(asset).catch(() => rememberShort(`crypto:binance-days:v1:${id}`, 6 * HOUR, () => binanceDays(asset, BINANCE_FROM))),
    lastYear(asset).catch(() => null),
  ]);
  const bars = new Map(long.data);
  const last = [...bars.keys()].sort().at(-1) ?? "";
  for (const [t, price] of year?.data ?? []) if (t > last) bars.set(t, price);
  const data = [...bars].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([t, price]) => ({ t, price }));
  // An older history with the newest days on its end misses nothing.
  const current = year && !year.stale;
  return { data, savedAt: current ? year.savedAt : long.savedAt, stale: long.stale && !current };
}

export function sliceDaily(bars: DailyBar[], fromDay: string): DailyBar[] {
  return bars.filter((b) => b.t >= fromDay);
}
