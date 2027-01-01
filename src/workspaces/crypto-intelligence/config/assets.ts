import type { Ink } from "@/components/charts/inks";

export type AssetId = "btc" | "eth" | "bnb";

export interface AssetDef {
  id: AssetId;
  symbol: string;
  name: string;
  /** CoinGecko id. */
  cg: string;
  /** Binance spot and USDT-M symbol. */
  binance: string;
  /** Coin Metrics community asset code. */
  cm: string;
  /** Close to the coin's own brand, the same on every chart. */
  ink: Ink;
}

/** Fixed set. Order is the order of every chart and table. */
export const ASSETS: AssetDef[] = [
  {
    id: "btc",
    symbol: "BTC",
    name: "Bitcoin",
    cg: "bitcoin",
    binance: "BTCUSDT",
    cm: "btc",
    ink: "orange",
  },
  {
    id: "eth",
    symbol: "ETH",
    name: "Ethereum",
    cg: "ethereum",
    binance: "ETHUSDT",
    cm: "eth",
    ink: "violet",
  },
  {
    id: "bnb",
    symbol: "BNB",
    name: "BNB",
    cg: "binancecoin",
    binance: "BNBUSDT",
    cm: "bnb",
    ink: "yellow",
  },
];

export function assetById(id: AssetId): AssetDef {
  return ASSETS.find((a) => a.id === id) ?? ASSETS[0];
}
