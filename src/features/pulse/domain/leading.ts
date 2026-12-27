import { availableOn } from "@/lib/freshness";
import type { Observation, SeriesResult } from "@/lib/types";
import type { Indicator } from "../config/indicators";

export interface LeadingSign {
  id: string;
  /** Better than half a year ago. Null while there is nothing to compare, or no difference. */
  improving: boolean | null;
  known: boolean;
}

const SPAN = 6;
/** Older than this at a month end: the series had stopped, so it has no say. */
const MAX_AGE_MONTHS = 6;
const MIN_KNOWN = 5;

const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const lastDay = (index: number) => new Date(Date.UTC(Math.floor(index / 12), (index % 12) + 1, 0)).toISOString().slice(0, 10);

/** The newest value that was already published by the end of a month. */
function knownBy({ observations, frequency, lag }: SeriesResult, month: number): Observation | null {
  const end = lastDay(month);
  const last = observations.findLast(([date]) => availableOn(date, frequency, lag) <= end);
  return last && month - monthIndex(last[0]) <= MAX_AGE_MONTHS ? last : null;
}

/** Which leading series point up at the end of the last full month. */
export function leadingSigns(indicators: Indicator[], series: Record<string, SeriesResult>, today: string): LeadingSign[] {
  const month = monthIndex(today) - 1;
  return indicators
    .filter((i) => i.leading && i.good !== 0 && series[i.id]?.observations.length)
    .map(({ id, good, neutral }) => {
      const now = knownBy(series[id], month);
      const before = knownBy(series[id], month - SPAN);
      if (!now || !before) return { id, improving: null, known: false };
      // Series with a neutral level are judged by the side they are on, as published studies do.
      const distance = now[1] - (neutral ?? before[1]);
      return { id, improving: distance === 0 ? null : distance > 0 === good > 0, known: true };
    });
}

/** Too few signs say nothing about the whole. */
export function leadingShare(signs: LeadingSign[]): { better: number; total: number } | null {
  const known = signs.filter((s) => s.known);
  return known.length < MIN_KNOWN || known.length * 2 < signs.length ? null : { better: known.filter((s) => s.improving).length, total: known.length };
}
