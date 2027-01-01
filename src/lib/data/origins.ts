import type { ProviderSpec, SeriesSpec } from "@/lib/server/providers/specs";
import type { SourceRef } from "@/lib/types";

/**
 * FRED passes most of its series on. When it is silent, the office that publishes a series
 * answers for it: the same series from closer to its source, never a similar one.
 */
const TREASURY: SourceRef = { name: "U.S. Treasury", url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve" };
const BLS: SourceRef = { name: "U.S. Bureau of Labor Statistics", url: "https://www.bls.gov/data/" };
const INDEED: SourceRef = { name: "Indeed Hiring Lab", url: "https://github.com/hiring-lab/job_postings_tracker" };
const EIA: SourceRef = { name: "U.S. Energy Information Administration", url: "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm" };
const POLICY: SourceRef = { name: "Economic Policy Uncertainty", url: "https://www.policyuncertainty.com/" };

export const ORIGINS = {
  DGS10: TREASURY,
  T10Y2Y: TREASURY,
  T10Y3M: TREASURY,
  T10YIE: TREASURY,
  UNRATE: BLS,
  CPIAUCNS: BLS,
  CES0500000003: BLS,
  TEMPHELPS: BLS,
  JTSJOR: BLS,
  VIXCLS: { name: "Cboe", url: "https://www.cboe.com/tradable_products/vix/vix_historical_data/" },
  DFEDTARU: { name: "Federal Reserve Bank of New York", url: "https://www.newyorkfed.org/markets/reference-rates/effr" },
  MORTGAGE30US: { name: "Freddie Mac", url: "https://www.freddiemac.com/pmms" },
  UMCSENT: { name: "University of Michigan", url: "https://www.sca.isr.umich.edu/" },
  WEI: { name: "Federal Reserve Bank of Dallas", url: "https://www.dallasfed.org/research/wei" },
  IHLIDXUS: INDEED,
  IHLIDXUSTPSOFTDEVE: INDEED,
  RSAFS: { name: "U.S. Census Bureau", url: "https://www.census.gov/retail/sales.html" },
  NEWORDER: { name: "U.S. Census Bureau", url: "https://www.census.gov/manufacturing/m3/index.html" },
  PERMIT: { name: "U.S. Census Bureau", url: "https://www.census.gov/construction/nrc/index.html" },
  PNGASEUUSDM: { name: "International Monetary Fund", url: "https://data.imf.org/en/datasets/IMF.RES:PCPS" },
  ICSA: { name: "U.S. Department of Labor", url: "https://oui.doleta.gov/unemploy/claims.asp" },
  DCOILBRENTEU: EIA,
  DCOILWTICO: EIA,
  USEPUINDXM: POLICY,
  GEPUCURRENT: POLICY,
  EUEPUINDXM: POLICY,
} satisfies Record<string, SourceRef>;

export type OriginId = keyof typeof ORIGINS;

/** Series of the Federal Reserve Board and the BEA that DBnomics copies every few weeks. */
const FRED_MIRRORS: Record<string, { path: string; monthStart?: true }> = {
  DTWEXBGS: { path: "FED/H10/JRXWTFB_N.B" },
  A191RL1Q225SBEA: { path: "BEA/NIPA-T10101/A191RL-Q" },
  INDPRO: { path: "FED/G17_IP_MAJOR_INDUSTRY_GROUPS/IP.B50001.S", monthStart: true },
  DRCCLACBS: { path: "FED/CHGDEL/STFBQDCC%25STFBAILCC_XEOP_MA.Q", monthStart: true },
};

/** Where else exactly this series can be read, in the order to try. */
export function backupsOf(spec: SeriesSpec): ProviderSpec[] {
  if (spec.fallback) return spec.fallback;
  if (spec.provider === "fred") {
    if (spec.id in ORIGINS) return [{ provider: "origin", id: spec.id as OriginId }];
    const mirror = FRED_MIRRORS[spec.id];
    return mirror ? [{ provider: "dbnomics", ...mirror }] : [];
  }
  if (spec.provider === "ecb") return [{ provider: "dbnomics", path: `ECB/${spec.flow}/${spec.key}` }];
  if (spec.provider === "bis" && spec.file === "SPP") {
    const [, country, , unit] = spec.key.split(":");
    return [{ provider: "fred", id: `Q${country}R${unit}BIS` }];
  }
  return [];
}
