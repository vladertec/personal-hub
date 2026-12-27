/**
 * Permitted logo files in /public/logos.
 * The artwork is from Simple Icons (CC0). Brand names stay trademarks and are
 * used only to identify the company already listed in the universe.
 * A missing symbol is intentional: there is no logo we are allowed to ship,
 * and the tile shows the name instead of a broken image.
 * The exchange is not stored here — it comes back with the price quote.
 */
export const LOGO_SLUG: Record<string, string> = {
  AAPL: "apple",
  INTC: "intel",
  QCOM: "qualcomm",
  CSCO: "cisco",
  PATH: "uipath",
  NVDA: "nvidia",
  AMD: "amd",
  AVGO: "broadcom",
  GOOGL: "google",
  META: "meta",
  NFLX: "netflix",
  T: "atandt",
  VZ: "verizon",
  TSLA: "tesla",
  MCD: "mcdonalds",
  KO: "cocacola",
  V: "visa",
  MA: "mastercard",
  BAC: "bankofamerica",
  GS: "goldmansachs",
  ABBV: "abbvie",
  MRK: "merck",
  CAT: "caterpillar",
  DELL: "dell",
  PLTR: "palantir",
  SNOW: "snowflake",
  ROK: "rockwellautomation",
  SMCI: "supermicro",
  "SAP.DE": "sap",
  "SIE.DE": "siemens",
  "NOKIA.HE": "nokia",
  "ERIC-B.ST": "ericsson",
  "VOW3.DE": "volkswagen",
  "AIR.PA": "airbus",
  "SU.PA": "schneiderelectric",
  "DTE.DE": "deutschetelekom",
  "RMS.PA": "hermes",
  "STMPA.PA": "stmicroelectronics",
  "HM-B.ST": "handm",
  "VOLV-B.ST": "volvo",
  "1810.HK": "xiaomi",
  "9888.HK": "baidu",
  "3690.HK": "meituan",
  "0100.HK": "minimax",
  "7203.T": "toyota",
  "6758.T": "sony",
  "005930.KS": "samsung",
  "ABBN.SW": "abb",
  "035420.KS": "naver",
  "SHEL.L": "shell",
  "HSBA.L": "hsbc",
  "HDFCBANK.NS": "hdfcbank",
};

export function logoSlug(symbol: string): string | undefined {
  return LOGO_SLUG[symbol];
}
