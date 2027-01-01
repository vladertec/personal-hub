import "server-only";
import { ASSETS, type AssetId } from "../config/assets";
import type { AssetQuote, OverviewResponse } from "../domain/types";
import { fetchCgMarkets, fetchTickers } from "./feeds";
import { rememberShort } from "./remember";

type Body = Omit<OverviewResponse, "fetchedAt" | "stale">;

function quote(id: AssetId, patch: Omit<AssetQuote, "id">): AssetQuote {
  return { id, ...patch };
}

async function loadGecko(): Promise<Body> {
  const rows = await fetchCgMarkets(ASSETS.map((a) => a.cg).join(","));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const assets = ASSETS.map((asset) => {
    const row = byId.get(asset.cg);
    return quote(asset.id, {
      price: row?.current_price ?? null,
      change24h: row?.price_change_percentage_24h ?? null,
      marketCap: row?.market_cap ?? null,
      ath: row?.ath ?? null,
      athDate: row?.ath_date ?? null,
      athDistancePct: row?.ath_change_percentage ?? null,
      source: "coingecko",
    });
  });
  if (assets.every((a) => a.price == null)) throw new Error("CoinGecko returned no prices");
  return { assets, notices: [] };
}

async function loadBinance(): Promise<Body> {
  const tickers = await fetchTickers(ASSETS.map((a) => a.binance));
  const bySymbol = new Map(tickers.map((row) => [row.symbol, row]));
  const assets = ASSETS.map((asset) => {
    const row = bySymbol.get(asset.binance);
    const price = row ? Number(row.lastPrice) : null;
    const change = row ? Number(row.priceChangePercent) : null;
    return quote(asset.id, {
      price: Number.isFinite(price) ? price : null,
      change24h: Number.isFinite(change) ? change : null,
      marketCap: null,
      ath: null,
      athDate: null,
      athDistancePct: null,
      source: "binance",
    });
  });
  if (assets.every((a) => a.price == null)) throw new Error("Binance returned no prices");
  return {
    assets,
    notices: [{ id: "snapshotFallback" }],
  };
}

/** After this long a price is old, and Binance has a live one. */
const OLD = 10 * 60_000;

/**
 * CoinGecko first. When it fails, live prices come from Binance, and the last CoinGecko copy still
 * tells the record price and the number of coins, which hardly change in a day.
 */
export async function getOverview(): Promise<OverviewResponse> {
  const gecko = await rememberShort("crypto:overview:cg:v3", 60_000, loadGecko).catch(() => null);
  const answer = (body: Body, savedAt: number, stale: boolean): OverviewResponse => ({ ...body, fetchedAt: new Date(savedAt).toISOString(), stale });
  if (gecko && (!gecko.stale || Date.now() - gecko.savedAt < OLD)) return answer(gecko.data, gecko.savedAt, gecko.stale);
  const live = await rememberShort("crypto:overview:bx:v2", 60_000, loadBinance).catch(() => null);
  if (live && (!live.stale || !gecko || live.savedAt > gecko.savedAt)) return answer(gecko ? withRecords(live.data, gecko.data) : live.data, live.savedAt, live.stale);
  if (gecko) return answer(gecko.data, gecko.savedAt, true);
  throw new Error("Neither CoinGecko nor Binance answers");
}

export function withRecords(live: Body, older: Body): Body {
  const assets = live.assets.map((a) => {
    const old = older.assets.find((x) => x.id === a.id);
    if (!old || a.price == null) return a;
    const record = old.ath != null && a.price > old.ath ? { ath: a.price, athDate: new Date().toISOString() } : { ath: old.ath, athDate: old.athDate };
    return {
      ...a,
      ...record,
      athDistancePct: record.ath ? (a.price / record.ath - 1) * 100 : null,
      marketCap: old.marketCap && old.price ? (old.marketCap / old.price) * a.price : null,
    };
  });
  return { ...live, assets };
}
