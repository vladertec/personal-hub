import type { Observation } from "@/lib/types";

/** Mean of the last twelve months at every month, so the holiday slump does not look like a fall. */
export function yearlyMean(points: Observation[]): Observation[] {
  return points.slice(11).map(([date], i): Observation => [date, Math.round(points.slice(i, i + 12).reduce((sum, [, v]) => sum + v, 0) / 12)]);
}

/** The last `count` values together, and as many a year earlier. The points have to be months without a gap. */
export function againstYearAgo(points: Observation[], count: number): { now: number; before: number; change: number } | null {
  if (points.length < 12 + count) return null;
  const sum = (part: Observation[]) => part.reduce((total, [, v]) => total + v, 0);
  const now = sum(points.slice(-count));
  const before = sum(points.slice(-12 - count, -12));
  return before > 0 ? { now, before, change: (now / before - 1) * 100 } : null;
}
