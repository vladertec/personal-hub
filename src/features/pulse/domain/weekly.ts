import type { Observation, SeriesResult } from "@/lib/types";

const DAY = 86_400_000;
/** Older history adds work but almost nothing to today's reading. */
const FIRST_DATE = "1985-01-01";

/** Monday of the week a date belongs to. */
export function weekStart(date: string): string {
  const ms = Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
  const weekday = (new Date(ms).getUTCDay() + 6) % 7;
  return new Date(ms - weekday * DAY).toISOString().slice(0, 10);
}

/** Daily series are read once a week, on the last day of it, so one odd session does not switch a warning. */
export function weekly(series: SeriesResult): SeriesResult {
  const recent = series.observations.filter(([date]) => date >= FIRST_DATE);
  if (series.frequency !== "D") return { ...series, observations: recent };
  const byWeek = new Map<string, Observation>(recent.map((obs) => [weekStart(obs[0]), obs]));
  return { ...series, frequency: "W", observations: [...byWeek.values()] };
}
