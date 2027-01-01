import type { Observation } from "@/lib/types";

const DAY = 86_400_000;
/** A new download with less than this share of the points we had is a broken file. */
const LEAST_KEPT = 0.6;
/** A reading this many times off the usual ones is a lost decimal point, unless the series has moved like that before. */
const JUMP = 50;
/** Longer steps are yearly figures, which may change by any factor, such as deaths in a war. */
const YEARLY = 300 * DAY;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * What a download has to pass before it replaces the last good copy: real dates in order, numbers,
 * nothing from the future, no lost history and no last value far outside everything before it.
 * Returns the tidy list or throws, and then the last good copy stays.
 */
export function soundObservations(loaded: Observation[], before?: Observation[], now = Date.now()): Observation[] {
  const byDate = new Map<string, number>();
  let sorted = true;
  let last = "";
  for (const [date, value] of loaded) {
    if (typeof value !== "number" || !Number.isFinite(value) || !/^\d{4}-\d{2}-\d{2}/.test(date) || Number.isNaN(Date.parse(date))) continue;
    if (date <= last) sorted = false;
    last = date;
    byDate.set(date, value);
  }
  if (byDate.size === 0) throw new Error("The source sent no readable numbers");
  const clean: Observation[] = [...byDate];
  if (!sorted) clean.sort((a, b) => (a[0] < b[0] ? -1 : 1));

  const newest = clean.at(-1)!;
  if (Date.parse(newest[0]) > now + 2 * DAY) throw new Error(`The source sent a date in the future, ${newest[0]}`);
  const recent = clean.slice(-13, -1).map(([, v]) => v);
  const step = clean.length > 1 ? Date.parse(newest[0]) - Date.parse(clean.at(-2)![0]) : 0;
  if (recent.length >= 6 && step < YEARLY && newest[1] > 0 && recent.every((v) => v > 0)) {
    const usual = median(recent);
    // Near zero a small move is a large factor: 0.1% after 5% is a slowdown. So it also has to be a larger step than any before.
    const usualStep = clean.slice(1, -1).reduce((most, [, v], i) => Math.max(most, Math.abs(v - clean[i][1])), 0);
    if ((newest[1] > usual * JUMP || newest[1] < usual / JUMP) && Math.abs(newest[1] - usual) > usualStep) throw new Error(`The source sent ${newest[1]} after values near ${usual}`);
  }
  if (!before || clean.length >= before.length * LEAST_KEPT) return clean;
  // A publisher may shorten its file, as ICE did with credit spreads. The years it dropped stay from the last copy.
  if (newest[0] < before.at(-1)![0] || !agrees(clean, before)) throw new Error(`The source sent ${clean.length} points instead of ${before.length}`);
  return [...before.filter(([date]) => date < clean[0][0]), ...clean];
}

/** Two copies of one series have the same values where both have a date. */
function agrees(a: Observation[], b: Observation[]): boolean {
  const other = new Map(b);
  const shared = a.filter(([date]) => other.has(date));
  return shared.length >= Math.max(1, a.length * 0.5) && shared.filter(([date, v]) => Math.abs(v - other.get(date)!) <= Math.abs(v) * 0.02).length >= shared.length * 0.9;
}

/** The same for a file with many series. One odd column does not cost the others: it keeps its last good copy or drops out. */
export function soundTable(loaded: Record<string, Observation[]>, before?: Record<string, Observation[]>, now = Date.now()): Record<string, Observation[]> {
  const out: Record<string, Observation[]> = {};
  for (const [name, rows] of Object.entries(loaded)) {
    try {
      out[name] = soundObservations(rows, before?.[name], now);
    } catch {
      if (before?.[name]) out[name] = before[name];
    }
  }
  if (Object.keys(out).length === 0) throw new Error("The source sent no readable series");
  return out;
}
