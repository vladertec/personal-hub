import type { Observation } from "@/lib/types";
import { percentileRank, SortedWindow } from "@/lib/stats";

/** Trading days in the comparison window: two years. */
const WINDOW = 504;
const MINIMUM = 250;
const MAX_AGE_DAYS = 7;

export interface MoodInput {
  shares: Observation[];
  vix: Observation[];
  spread: Observation[];
  gold: Observation[];
  chips: Observation[];
}

export const MOOD_PARTS = ["momentum", "calm", "credit", "haven", "appetite"] as const;
export type MoodPart = (typeof MOOD_PARTS)[number];

/** Values of `source` as they stood on each date. Older than a week counts as missing. */
function onDates(dates: string[], source: Observation[]): (number | null)[] {
  let at = -1;
  return dates.map((date) => {
    while (at + 1 < source.length && source[at + 1][0] <= date) at++;
    if (at < 0 || Date.parse(date) - Date.parse(source[at][0]) > MAX_AGE_DAYS * 86_400_000) return null;
    return source[at][1];
  });
}

/** Distance in percent from the average of the last `days` values. */
function versusAverage(values: (number | null)[], days: number): (number | null)[] {
  return values.map((v, i) => {
    if (v === null || i + 1 < days) return null;
    const window = values.slice(i + 1 - days, i + 1).filter((x): x is number => x !== null);
    return window.length < days * 0.9 ? null : (v / (window.reduce((a, b) => a + b, 0) / window.length) - 1) * 100;
  });
}

const change = (values: (number | null)[], days: number) =>
  values.map((v, i) => {
    const before = values[i - days];
    return v === null || before == null || before <= 0 ? null : (v / before - 1) * 100;
  });

const minus = (a: (number | null)[], b: (number | null)[]) => a.map((x, i) => (x === null || b[i] === null ? null : x - b[i]!));

/** Place of each value among the two years before it, 0 to 100. */
function rank(values: (number | null)[], invert: boolean): (number | null)[] {
  const window = new SortedWindow();
  return values.map((v, i) => {
    const old = values[i - WINDOW];
    if (old != null) window.remove(old);
    const place = v === null || window.sorted.length < MINIMUM ? null : percentileRank(window.sorted, v);
    if (v !== null) window.add(v);
    return place === null ? null : invert ? 100 - place : place;
  });
}

/**
 * The hub's own gauge of fear and greed among US investors. Five parts, each
 * ranked against its own last two years, count equally. It is not the index CNN
 * publishes, which has no open data.
 */
export function marketMood(input: MoodInput): { mood: Observation[]; parts: Record<MoodPart, Observation[]> } {
  const dates = input.shares.map(([d]) => d);
  const shares = input.shares.map(([, v]): number | null => v);
  const vix = onDates(dates, input.vix);
  const chips = onDates(dates, input.chips);
  const columns: Record<MoodPart, (number | null)[]> = {
    momentum: rank(versusAverage(shares, 125), false),
    calm: rank(versusAverage(vix, 50), true),
    credit: rank(onDates(dates, input.spread), true),
    haven: rank(minus(change(shares, 20), change(onDates(dates, input.gold), 20)), false),
    appetite: rank(minus(change(chips, 20), change(shares, 20)), false),
  };
  const mood: Observation[] = [];
  const parts = Object.fromEntries(MOOD_PARTS.map((p) => [p, [] as Observation[]])) as Record<MoodPart, Observation[]>;
  dates.forEach((date, i) => {
    const values = MOOD_PARTS.map((p) => columns[p][i]);
    // All five or nothing: with one part missing the average would mean something else that day.
    if (values.some((v) => v === null)) return;
    MOOD_PARTS.forEach((p, k) => parts[p].push([date, Math.round(values[k]!)]));
    mood.push([date, Math.round((values as number[]).reduce((a, b) => a + b, 0) / values.length)]);
  });
  return { mood, parts };
}
