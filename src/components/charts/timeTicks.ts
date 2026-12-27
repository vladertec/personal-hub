import type { Frequency } from "@/lib/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Counts from a fixed origin, so labels stay on the same dates while the chart is moved. */
function* years(from: number, to: number, step: number) {
  for (let y = Math.ceil(new Date(from).getUTCFullYear() / step) * step; ; y += step) {
    const at = Date.UTC(y, 0, 1);
    if (at > to) return;
    if (at >= from) yield at;
  }
}

function* months(from: number, to: number, step: number) {
  const start = new Date(from);
  for (let m = Math.floor((start.getUTCFullYear() * 12 + start.getUTCMonth()) / step) * step; ; m += step) {
    const at = Date.UTC(Math.floor(m / 12), m % 12, 1);
    if (at > to) return;
    if (at >= from) yield at;
  }
}

/** Days inside a month, dropping one that would crowd the first day of the next month. */
function* days(from: number, to: number, step: number) {
  for (const first of months(from - 31 * DAY, to, 1)) {
    const month = new Date(first);
    const length = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
    for (let d = 1; d <= length && (step === 1 || d === 1 || length - d >= step / 2); d += step) {
      const at = first + (d - 1) * DAY;
      if (at >= from && at <= to) yield at;
    }
  }
}

/** Local clock hours: intraday charts are read in the reader's own time. */
function* hours(from: number, to: number, step: number) {
  const at = new Date(from);
  at.setMinutes(0, 0, 0);
  at.setHours(Math.floor(at.getHours() / step) * step);
  while (at.getTime() <= to) {
    if (at.getTime() >= from) yield at.getTime();
    at.setHours(at.getHours() + step);
  }
}

function* minutes(from: number, to: number, step: number) {
  const size = step * 60_000;
  for (let at = Math.ceil(from / size) * size; at <= to; at += size) yield at;
}

/** The same calendar day as the reader's clock has it, so an intraday chart labels it as a date and not as 02:00. */
function localMidnight(utc: number): number {
  const d = new Date(utc);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()).getTime();
}

const CALENDAR: [typeof years, number[], number][] = [
  [days, [1, 2, 7, 14], DAY],
  [months, [1, 3, 6], 30.4 * DAY],
  [years, [1, 2, 5, 10, 20, 50], 365.25 * DAY],
];
const CLOCK: typeof CALENDAR = [
  [minutes, [5, 15, 30], 60_000],
  [hours, [1, 2, 3, 6, 12, 24], HOUR],
];

/** No label finer than the data: a yearly series has nothing to show for July. */
export const FINEST_STEP: Record<Frequency, number> = { D: 0, W: 0, M: 28 * DAY, Q: 90 * DAY, A: 365 * DAY };

/** Round dates for a time axis: the finest step that leaves room for `max` labels and is not finer than `least`. */
export function timeTicks(from: number, to: number, max: number, intraday = false, least = 0): number[] {
  const clock = intraday && to - from < 20 * DAY;
  for (const [walk, steps, size] of clock ? CLOCK : CALENDAR) {
    for (const step of steps) {
      if (size * step < least || (to - from) / (size * step) > max) continue;
      const at = [...walk(from, to, step)];
      return intraday && !clock ? at.map(localMidnight).filter((t) => t >= from && t <= to) : at;
    }
  }
  return [];
}
