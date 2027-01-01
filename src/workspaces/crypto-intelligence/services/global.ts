import "server-only";
import type { Observation } from "@/lib/types";
import { globalInterval, windowStart, type CryptoPeriodId } from "../domain/periods";
import { stamp } from "../domain/series";
import type { GlobalResponse, Note } from "../domain/types";
import { fetchCmcGlobal, type CmcGlobalPoint } from "./feeds";
import { remember, rememberShort } from "./remember";

const DAY = 86_400_000;
/** Stay under CoinMarketCap's 2200-point cap, with room for the boundary day. */
const CHUNK = 1900 * DAY;
/** First day CoinMarketCap published a whole-market series. */
const HISTORY_START = Date.UTC(2013, 3, 28);

function dedupe(rows: CmcGlobalPoint[]): CmcGlobalPoint[] {
  const byTime = new Map<string, CmcGlobalPoint>();
  for (const row of rows) byTime.set(row.t, row);
  return [...byTime.values()].sort((a, b) => (a.t < b.t ? -1 : 1));
}

/** One request when the window is short. Daily history is split so a 10-year range still fits. */
async function loadRange(start: Date, end: Date, interval: "5m" | "1h" | "1d"): Promise<CmcGlobalPoint[]> {
  const endMs = end.getTime();
  const step = interval === "1d" ? CHUNK : endMs;
  const rows: CmcGlobalPoint[] = [];
  let cursor = start.getTime();
  while (cursor < endMs) {
    const chunkEnd = Math.min(endMs, cursor + step);
    rows.push(...(await fetchCmcGlobal(Math.floor(cursor / 1000), Math.floor(chunkEnd / 1000), interval)));
    if (chunkEnd >= endMs) break;
    cursor = chunkEnd;
  }
  return dedupe(rows);
}

/** Percent change from the latest point back by about `ms`. Null when that older point is missing. */
function changeBack(points: Observation[], ms: number): number | null {
  if (points.length < 2) return null;
  const last = points[points.length - 1];
  const lastMs = stamp(last[0]);
  let base: Observation | null = null;
  for (const point of points) {
    if (stamp(point[0]) <= lastMs - ms) base = point;
  }
  if (!base || !(base[1] > 0) || !(last[1] > 0)) return null;
  if (lastMs - stamp(base[0]) > ms * 1.5) return null;
  return (last[1] / base[1] - 1) * 100;
}

function column(rows: CmcGlobalPoint[], pick: (row: CmcGlobalPoint) => number | null): Observation[] {
  const out: Observation[] = [];
  for (const row of rows) {
    const value = pick(row);
    if (value != null && Number.isFinite(value) && value > 0) out.push([row.t, value]);
  }
  return out;
}

/** Hourly totals of the last day, the newest there are. */
const lastHours = () =>
  rememberShort("crypto:global:day:v1", 60_000, () => {
    const end = new Date();
    return loadRange(new Date(end.getTime() - 30 * 60 * 60 * 1000), end, "1h");
  });

/** A daily line is kept for hours. Its last day is the newest hourly total, so the headline is never older than the one of a short period. */
export function withNewest(days: CmcGlobalPoint[], hours: CmcGlobalPoint[]): CmcGlobalPoint[] {
  const newest = hours.at(-1);
  if (!newest) return days;
  const today = newest.t.slice(0, 10);
  if (today < (days.at(-1)?.t ?? "")) return days;
  return [...days.filter((row) => row.t < today), { ...newest, t: today }];
}

export async function getGlobal(period: CryptoPeriodId): Promise<GlobalResponse> {
  const interval = globalInterval(period);
  const end = new Date();
  const start = period === "max" ? new Date(HISTORY_START) : windowStart(period, end);
  const load = () => loadRange(start, end, interval);
  const hit =
    interval === "1d"
      ? await remember(`crypto:global:v3:${period}`, 6 * 60 * 60 * 1000, load)
      : await rememberShort(`crypto:global:v2:${period}`, 60_000, load);
  const day = await lastHours().catch(() => null);
  const newest = day && !day.stale ? day : null;
  const rows = interval === "1d" && newest ? withNewest(hit.data, newest.data) : hit.data;
  if (rows.length === 0) throw new Error("CoinMarketCap returned no market cap");

  const marketCap = column(rows, (row) => row.cap);
  const notices: Note[] = [];
  if (period !== "max" && stamp(rows[0].t) > start.getTime() + 3 * DAY) {
    notices.push({ id: "globalPartial", vars: { date: rows[0].t.slice(0, 10) } });
  }

  // The chart's own spacing depends on the period, so the 24-hour figure always comes from hourly bars. Every page
  // uses this one: the figure CoinGecko publishes can disagree with its own coins, for example -4.4% on a day when
  // the three largest rose.
  const change24h = (day && changeBack(column(day.data, (row) => row.cap), DAY)) ?? changeBack(marketCap, DAY);

  return {
    period,
    interval,
    marketCap,
    btcDominance: column(rows, (row) => row.btc),
    ethDominance: column(rows, (row) => row.eth),
    restDominance: column(rows, (row) => (row.btc == null || row.eth == null ? null : Math.max(0, 100 - row.btc - row.eth))),
    change24h,
    fetchedAt: new Date(interval === "1d" && newest ? newest.savedAt : hit.savedAt).toISOString(),
    stale: hit.stale && !(interval === "1d" && newest),
    notices,
  };
}
