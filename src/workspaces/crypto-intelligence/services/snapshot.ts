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

export async function getOverview(): Promise<OverviewResponse> {
  try {
    const hit = await rememberShort("crypto:overview:cg:v3", 60_000, loadGecko);
    return { ...hit.data, fetchedAt: new Date(hit.savedAt).toISOString(), stale: hit.stale };
  } catch {
    const hit = await rememberShort("crypto:overview:bx:v2", 60_000, loadBinance);
    return { ...hit.data, fetchedAt: new Date(hit.savedAt).toISOString(), stale: hit.stale };
  }
}
