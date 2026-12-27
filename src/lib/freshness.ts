import type { Frequency, SeriesFreshness } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** How long a downloaded copy is reused. Follows how often the publisher can change it. */
const REFRESH_MS: Record<Frequency, number> = { D: 4 * HOUR, W: 8 * HOUR, M: 12 * HOUR, Q: 24 * HOUR, A: 48 * HOUR };

/** Usual gap between the end of a period and its publication, when a series does not set its own. */
const DEFAULT_LAG_DAYS: Record<Frequency, number> = { D: 3, W: 7, M: 35, Q: 80, A: 300 };

/** Slack on top of the usual gap before a series is called late: holidays, shifted release days. */
const GRACE_DAYS: Record<Frequency, number> = { D: 4, W: 5, M: 14, Q: 30, A: 90 };

const PERIOD_DAYS: Record<Frequency, number> = { D: 1, W: 7, M: 31, Q: 92, A: 366 };

export function refreshMs(freq: Frequency): number {
  return REFRESH_MS[freq];
}

export function lagDays(freq: Frequency, lag?: number): number {
  return lag ?? DEFAULT_LAG_DAYS[freq];
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Observations are stored under the first day of their period. This is its last day. */
export function periodEnd(date: string, freq: Frequency): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7)) - 1;
  if (freq === "A") return `${y}-12-31`;
  if (freq === "Q") return iso(Date.UTC(y, Math.floor(m / 3) * 3 + 3, 0));
  if (freq === "M") return iso(Date.UTC(y, m + 1, 0));
  return date.slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return iso(Date.parse(`${date.slice(0, 10)}T00:00:00Z`) + days * DAY);
}

/** First day on which this observation could normally be known. Guards against look-ahead. */
export function availableOn(date: string, freq: Frequency, lag?: number): string {
  return addDays(periodEnd(date, freq), lagDays(freq, lag));
}

/**
 * current  the next observation is not due yet
 * delayed  it is due and has not appeared
 * outdated a whole further period has passed: treat the last value as history
 */
export function freshnessOf(lastDate: string, freq: Frequency, lag?: number, now = Date.now()): SeriesFreshness {
  const end = Date.parse(`${periodEnd(lastDate, freq)}T00:00:00Z`);
  const due = end + (PERIOD_DAYS[freq] + lagDays(freq, lag) + GRACE_DAYS[freq]) * DAY;
  if (now <= due) return "current";
  return now <= due + (PERIOD_DAYS[freq] + GRACE_DAYS[freq]) * DAY ? "delayed" : "outdated";
}
