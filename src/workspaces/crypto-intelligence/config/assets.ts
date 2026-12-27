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
  /** Place in the shared chart palette, so a coin has the same colour on every chart. */
  colorSlot: number;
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
    colorSlot: 3,
  },
  {
    id: "eth",
    symbol: "ETH",
    name: "Ethereum",
    cg: "ethereum",
    binance: "ETHUSDT",
    cm: "eth",
    colorSlot: 0,
  },
  {
    id: "bnb",
    symbol: "BNB",
    name: "BNB",
    cg: "binancecoin",
    binance: "BNBUSDT",
    cm: "bnb",
    colorSlot: 5,
  },
];

export function assetById(id: AssetId): AssetDef {
  return ASSETS.find((a) => a.id === id) ?? ASSETS[0];
}
