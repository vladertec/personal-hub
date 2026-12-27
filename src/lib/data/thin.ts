import type { SeriesResult } from "@/lib/types";

const DAY = 86_400_000;
/** Covers the one-year view and the comparison with a year ago. */
const DAILY_TAIL = 400 * DAY;
const WEEK = 7 * DAY;
/** The Unix epoch was a Thursday. With this shift a week ends on Sunday. */
const TO_MONDAY = 3 * DAY;

/**
 * A long daily history for a chart: every day of the last thirteen months and the last
 * day of each week before that. On a screen the line is the same, and it is a fifth of the size.
 */
export function thinDaily(series: SeriesResult): SeriesResult {
  const all = series.observations;
  if (series.frequency !== "D" || all.length < 600) return series;
  const cut = Date.parse(all[all.length - 1][0]) - DAILY_TAIL;
  const week = (i: number) => Math.floor((Date.parse(all[i][0]) + TO_MONDAY) / WEEK);
  return { ...series, observations: all.filter(([date], i) => Date.parse(date) >= cut || week(i) !== week(i + 1)) };
}
