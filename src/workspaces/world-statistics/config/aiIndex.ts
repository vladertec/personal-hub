import shares from "@/data/ai-shares.json";

/**
 * The companies behind the AI index, one listing each. They sell AI models, the
 * cloud those run on, or the chips, memory, machines and networks behind them.
 * Companies that only use AI, or only sell power to data centres, are left out.
 * The list is fixed on purpose: nothing a reader opens on the page can change it.
 */
export type AiRegion = "world" | "us" | "cn" | "eu";

export const AI_INDEX: Record<AiRegion, { symbols: string[]; /** No company counts for more than this. */ cap: number }> = {
  world: {
    cap: 0.1,
    symbols: [
      "NVDA", "MSFT", "GOOGL", "AMZN", "META", "AVGO", "2330.TW", "005930.KS", "MU", "AMD", "000660.KS", "ASML.AS", "PLTR", "0700.HK", "ORCL",
      "INTC", "ANET", "AMAT", "LRCX", "9988.HK", "ARM", "KLAC", "688981.SS", "MRVL", "6857.T", "8035.T", "CRWV", "9888.HK", "SNPS", "CDNS",
    ],
  },
  us: {
    cap: 0.15,
    symbols: ["NVDA", "MSFT", "GOOGL", "AMZN", "META", "AVGO", "MU", "AMD", "PLTR", "ORCL", "INTC", "ANET", "AMAT", "LRCX", "KLAC", "MRVL", "CRWV", "SNPS", "CDNS", "DELL"],
  },
  cn: {
    cap: 0.2,
    symbols: ["0700.HK", "9988.HK", "9888.HK", "688981.SS", "688256.SS", "688041.SS", "601138.SS", "300308.SZ", "300502.SZ", "002371.SZ", "002230.SZ", "0020.HK", "000977.SZ", "2513.HK", "0100.HK"],
  },
  eu: {
    cap: 0.25,
    symbols: ["ASML.AS", "SAP.DE", "ASM.AS", "BESI.AS", "IFX.DE", "NXPI", "STMPA.PA", "NOKIA.HE", "DSY.PA", "CAP.PA", "AIXA.DE", "SOI.PA"],
  },
};

/** Far enough back for five full years, and no further: a list made today flatters a distant past. */
export const AI_INDEX_FROM = "2018-06-01";

const CURRENCY: Record<string, string> = { TW: "TWD", KS: "KRW", HK: "HKD", SS: "CNY", SZ: "CNY", T: "JPY", AS: "EUR", DE: "EUR", PA: "EUR", HE: "EUR" };

/** The currency a share trades in, by its exchange. Without a suffix it is a dollar share from New York. */
export const rateOf = (symbol: string): string | undefined => {
  const exchange = symbol.split(".")[1];
  return exchange && `${CURRENCY[exchange]}=X`;
};

/** Millions of shares in issue, from `npm run ai:shares`. They change by a few percent a year. */
export const shareCount = (symbol: string): number | undefined => (shares.millions as Record<string, number>)[symbol];
