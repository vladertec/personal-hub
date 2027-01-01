import "server-only";
import type { Observation } from "@/lib/types";
import { ASSETS } from "../config/assets";
import { realizedVol, rollingVol } from "../domain/math";
import { windowStart, type CryptoPeriodId } from "../domain/periods";
import { inWindow } from "../domain/series";
import type { FundingRow, SentimentResponse, VolatilityRow } from "../domain/types";
import { fetchFng, fetchFunding, num } from "./feeds";
import { getMarket } from "./market";
import { remember, rememberShort } from "./remember";


function iso(ms: number): string {
  return new Date(ms).toISOString();
}

async function fearHistory() {
  return remember("crypto:fng:v2", 30 * 60 * 1000, async () => {
    const rows = await fetchFng();
    const history: Observation[] = rows
      .map((row) => {
        const value = num(row.value);
        const sec = num(row.timestamp);
        if (value == null || sec == null) return null;
        return [new Date(sec * 1000).toISOString().slice(0, 10), value] as Observation;
      })
      .filter((row): row is Observation => row != null)
      .sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const last = rows[0];
    return { value: num(last?.value), at: last ? iso(Number(last.timestamp) * 1000) : null, history };
  });
}

async function fundingRows(): Promise<{ row: FundingRow; stale: boolean }[]> {
  return Promise.all(
    ASSETS.map(async (asset) => {
      const hit = await rememberShort(`crypto:funding:v2:${asset.binance}`, 10 * 60 * 1000, () => fetchFunding(asset.binance)).catch(() => null);
      const rates = (hit?.data ?? []).map((p) => p.rate);
      return { stale: hit?.stale ?? false, row: { id: asset.id, rate: rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null } };
    }),
  );
}

function volatilityOf(period: CryptoPeriodId): Promise<{ rows: VolatilityRow[]; stale: boolean; interval: string } | null> {
  return getMarket({ period, pad: 0 })
    .then((market) => ({
      stale: market.stale,
      interval: market.interval,
      rows: market.assets.map((asset) => {
        const visible = inWindow(asset.price, market.windowStart);
        const values = visible.map(([, v]) => v);
        const vol = realizedVol(values, market.perYear);
        const rolling = rollingVol(values, market.perYear).flatMap((v, i) => (v == null ? [] : [[visible[i][0], v] as Observation]));
        return { id: asset.id, annualized: vol.annualized, samples: vol.samples, rolling };
      }),
    }))
    .catch(() => null);
}

export async function getSentiment(period: CryptoPeriodId): Promise<SentimentResponse> {
  const startMs = windowStart(period).getTime();
  const [fear, funding, vol] = await Promise.all([fearHistory().catch(() => null), fundingRows(), volatilityOf(period)]);
  if (!fear && !vol && funding.every((r) => r.row.rate === null)) throw new Error("No source of the mood answers");
  const history = (fear?.data.history ?? []).filter(([t]) => Date.parse(`${t}T00:00:00Z`) >= startMs);
  return {
    fearGreed: fear?.data.value != null && fear.data.at ? { value: fear.data.value, at: fear.data.at, history } : null,
    funding: funding.map((r) => r.row),
    volatility: vol?.rows ?? ASSETS.map((a) => ({ id: a.id, annualized: null, samples: 0, rolling: [] })),
    interval: vol?.interval ?? "1d",
    fetchedAt: new Date().toISOString(),
    stale: Boolean(fear?.stale || funding.some((r) => r.stale) || vol?.stale),
    notices: [],
  };
}
