import type { Frequency, Observation, PeriodId } from "./types";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Window length. Sub-day windows are exact durations.
 * `months` is set for calendar windows of 1M and longer.
 * "1 day" is the last 24 hours — there is no separate 24-hour filter.
 */
export const PERIODS: { id: PeriodId; ms: number; months?: number }[] = [
  { id: "5m", ms: 5 * MINUTE },
  { id: "30m", ms: 30 * MINUTE },
  { id: "1h", ms: HOUR },
  { id: "3h", ms: 3 * HOUR },
  { id: "1d", ms: DAY },
  { id: "3d", ms: 3 * DAY },
  { id: "1w", ms: 7 * DAY },
  { id: "1m", ms: 31 * DAY, months: 1 },
  { id: "2m", ms: 62 * DAY, months: 2 },
  { id: "3m", ms: 92 * DAY, months: 3 },
  { id: "4m", ms: 122 * DAY, months: 4 },
  { id: "6m", ms: 183 * DAY, months: 6 },
  { id: "1y", ms: 365 * DAY, months: 12 },
  { id: "5y", ms: 365 * 5 * DAY, months: 60 },
  { id: "10y", ms: 365 * 10 * DAY, months: 120 },
  { id: "20y", ms: 365 * 20 * DAY, months: 240 },
  { id: "max", ms: 365 * 500 * DAY, months: 6000 },
];

/** Price providers go back twenty years at most, so markets have no "max". */
export const MARKET_PERIODS = PERIODS.filter((p) => p.id !== "max");

export const DEFAULT_PERIOD: PeriodId = "3m";

function specFor(period: PeriodId) {
  return PERIODS.find((p) => p.id === period) ?? PERIODS.find((p) => p.id === DEFAULT_PERIOD)!;
}

export function periodMs(period: PeriodId): number {
  return specFor(period).ms;
}

/**
 * Shortest window worth drawing. A month of a monthly
 * series is one dot, and a quarter of it is three.
 */
const MIN_MS: Record<Frequency, number> = {
  D: 7 * DAY,
  W: 92 * DAY,
  M: 365 * DAY,
  Q: 365 * 5 * DAY,
  A: 365 * 10 * DAY,
};

/** Window used when the link does not name one: long enough to show a full cycle. */
const AUTO_PERIOD: Record<Frequency, PeriodId> = { D: "1y", W: "5y", M: "10y", Q: "20y", A: "max" };

export function autoPeriod(freq: Frequency): PeriodId {
  return AUTO_PERIOD[freq];
}

/** Only windows that suit the frequency and that the history can fill, plus the full history. */
export function usefulPeriods(freq: Frequency, first: string, last: string): PeriodId[] {
  const span = Date.parse(last) - Date.parse(first);
  return PERIODS.filter((p) => p.id === "max" || (p.ms >= MIN_MS[freq] && p.ms <= span * 1.02)).map((p) => p.id);
}

export function minPeriodFor(freq: Frequency): PeriodId {
  const min = MIN_MS[freq];
  return PERIODS.find((p) => p.ms >= min)!.id;
}

export function isPeriodSupported(period: PeriodId, freq: Frequency): boolean {
  return specFor(period).ms >= MIN_MS[freq];
}

/** If the requested period is too short for this frequency, use the smallest valid one. */
export function effectivePeriod(period: PeriodId, freq: Frequency): PeriodId {
  return isPeriodSupported(period, freq) ? period : minPeriodFor(freq);
}

export function periodStart(period: PeriodId, now = new Date()): Date {
  const d = new Date(now);
  const spec = specFor(period);
  if (!spec.months) return new Date(d.getTime() - spec.ms);
  const day = d.getDate();
  d.setMonth(d.getMonth() - spec.months);
  // The 31st of a month without one would run over into the next. The window starts on the last day there is.
  if (d.getDate() !== day) d.setDate(0);
  return d;
}

/**
 * Keeps observations inside the window, measured back from the latest observation
 * (not from today), so lagging monthly/annual data still shows the requested span.
 */
export function sliceToPeriod(obs: Observation[], period: PeriodId, freq: Frequency): Observation[] {
  if (obs.length === 0) return obs;
  const last = new Date(obs[obs.length - 1][0]);
  const anchor = freq === "D" || freq === "W" ? new Date() : last;
  if (period === "max") return obs;
  const start = periodStart(effectivePeriod(period, freq), anchor).toISOString().slice(0, 10);
  return obs.filter(([d]) => d >= start);
}
