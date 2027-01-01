import "server-only";
import type { Observation } from "@/lib/types";
import { ASSETS, type AssetDef } from "../config/assets";
import { barSpec, geckoDays, geckoInterval, perYear, windowStart, type CryptoPeriodId } from "../domain/periods";
import type { AssetMarket, MarketResponse, Note } from "../domain/types";
import { loadDaily, sliceDaily } from "./daily";
import { fetchCgChart, fetchKlines, type Kline } from "./feeds";
import { rememberShort } from "./remember";

const DAY = 86_400_000;

export interface MarketQuery {
  period: CryptoPeriodId;
  /** Extra bars before the window so MA 200 exists on the first visible point. */
  pad: number;
}

function bucket(ms: number, size: number): number {
  return Math.floor(ms / size) * size;
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function closes(bars: Kline[]): Observation[] {
  return bars.map((b) => [b.t, b.c]);
}

async function binanceBars(asset: AssetDef, interval: string, startMs: number): Promise<Kline[]> {
  // The key names the length of the window, not its moving start, so the last good copy is found again.
  const hours = Math.round((Date.now() - startMs) / 3_600_000);
  const hit = await rememberShort(`crypto:klines:v2:${asset.binance}:${interval}:${hours}`, 60_000, () =>
    fetchKlines(asset.binance, interval, startMs, Date.now()),
  );
  return hit.data;
}

function partialFrom(first: string | null, start: string, period: CryptoPeriodId): string | null {
  if (!first || period === "max") return null;
  const a = Date.parse(first.includes("T") ? first : `${first}T00:00:00Z`);
  const b = Date.parse(start.includes("T") ? start : `${start}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return a - b > 3 * DAY ? first : null;
}

const partialNotes = (assets: AssetMarket[]): Note[] =>
  assets.flatMap((a) => (a.partialFrom ? [{ id: "partial", vars: { name: ASSETS.find((x) => x.id === a.id)!.name, date: a.partialFrom } }] : []));

async function fromDaily(query: MarketQuery, start: Date): Promise<MarketResponse> {
  const from = new Date(start.getTime() - query.pad * DAY);
  const fromDay = query.period === "max" && query.pad === 0 ? "1970-01-01" : dayKey(from);
  const windowDay = query.period === "max" ? "1970-01-01" : dayKey(start);
  const loaded = await Promise.all(ASSETS.map((asset) => loadDaily(asset.id)));
  const stale = loaded.some((hit) => hit.stale);
  const notices: Note[] = [];

  const assets: AssetMarket[] = ASSETS.map((asset, i) => {
    const price = sliceDaily(loaded[i].data, fromDay).flatMap((bar): Observation[] => (bar.price == null ? [] : [[bar.t, bar.price]]));
    const began = price.find(([t]) => t >= windowDay)?.[0] ?? null;
    return { id: asset.id, price, partialFrom: partialFrom(began, windowDay, query.period) };
  });
  const asOf = assets.map((a) => a.price.at(-1)?.[0] ?? "").sort().at(-1);

  notices.push(...partialNotes(assets));
  if (asOf && Date.now() - Date.parse(`${asOf}T00:00:00Z`) > 4 * DAY) notices.push({ id: "dailyLag", vars: { date: asOf } });
  if (assets.every((a) => a.price.length === 0)) throw new Error("No daily prices");

  const savedAt = Math.min(...loaded.map((hit) => hit.savedAt));
  return {
    period: query.period,
    windowStart: windowDay,
    interval: "1d",
    perYear: 365,
    priceSource: "coinmetrics",
    assets,
    fetchedAt: new Date(stale ? savedAt : Date.now()).toISOString(),
    stale,
    notices,
  };
}

async function geckoFallback(query: MarketQuery, startMs: number): Promise<MarketResponse | null> {
  const days = geckoDays(query.period);
  const interval = geckoInterval(days);
  const hits = await Promise.all(
    ASSETS.map((asset) => rememberShort(`crypto:cgchart:v1:${asset.cg}:${days}`, 5 * 60 * 1000, () => fetchCgChart(asset.cg, days)).catch(() => null)),
  );
  if (hits.every((hit) => !hit)) return null;
  const windowIso = new Date(startMs).toISOString();
  const assets: AssetMarket[] = ASSETS.map((asset, i) => {
    const chart = hits[i]?.data;
    const price: Observation[] = [];
    for (const [ms, value] of chart?.prices ?? []) {
      if (ms < startMs || value == null) continue;
      price.push([new Date(ms).toISOString(), value]);
    }
    return {
      id: asset.id,
      price,
      partialFrom: partialFrom(price[0]?.[0] ?? null, windowIso, query.period),
    };
  });
  if (assets.every((a) => a.price.length === 0)) return null;
  return {
    period: query.period,
    windowStart: windowIso,
    interval,
    perYear: perYear(interval),
    priceSource: "coingecko",
    assets,
    fetchedAt: new Date().toISOString(),
    stale: hits.some((hit) => hit?.stale),
    notices: [{ id: "binanceFallback" }],
  };
}

async function fromBinance(query: MarketQuery, start: Date): Promise<MarketResponse> {
  const spec = barSpec(query.period);
  const startMs = bucket(start.getTime() - query.pad * spec.ms, spec.ms);
  let failed = 0;
  const sets = await Promise.all(
    ASSETS.map(async (asset) => {
      try {
        return await binanceBars(asset, spec.interval, startMs);
      } catch {
        failed += 1;
        return null;
      }
    }),
  );
  if (failed === ASSETS.length) {
    const fallback = await geckoFallback(query, start.getTime() - query.pad * spec.ms);
    if (fallback) return fallback;
    throw new Error("No intraday prices");
  }

  const windowIso = start.toISOString();
  const assets: AssetMarket[] = ASSETS.map((asset, i) => {
    const price = closes(sets[i] ?? []);
    const visible = price.filter(([t]) => t >= windowIso);
    return {
      id: asset.id,
      price,
      partialFrom: partialFrom(visible[0]?.[0] ?? null, windowIso, query.period),
    };
  });
  return {
    period: query.period,
    windowStart: windowIso,
    interval: spec.interval,
    perYear: spec.perYear,
    priceSource: "binance",
    assets,
    fetchedAt: new Date().toISOString(),
    stale: false,
    notices: partialNotes(assets),
  };
}

export async function getMarket(query: MarketQuery): Promise<MarketResponse> {
  const start = windowStart(query.period);
  const spec = barSpec(query.period);
  if (spec.interval === "1d") return fromDaily(query, start);
  return fromBinance(query, start);
}
