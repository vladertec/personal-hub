/** Small, dependency-free statistics. Every function takes plain numbers and leaves its input unchanged. */

export const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Middle value, or the average of the two in the middle. */
export function median(xs: number[]): number {
  const sorted = [...xs].sort((a, b) => a - b);
  const at = (sorted.length - 1) / 2;
  return (sorted[Math.floor(at)] + sorted[Math.ceil(at)]) / 2;
}

/** Position of the first element that is not below `x`. */
function lowerBound(sorted: number[], x: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Share of `sorted` below x, 0 to 100. Ties count half. */
export function percentileRank(sorted: number[], x: number): number {
  const below = lowerBound(sorted, x);
  let equal = 0;
  while (below + equal < sorted.length && sorted[below + equal] === x) equal++;
  return ((below + equal / 2) / sorted.length) * 100;
}

/** A window of values kept in order, for ranks that move through time. */
export class SortedWindow {
  readonly sorted: number[] = [];

  add(x: number) {
    this.sorted.splice(lowerBound(this.sorted, x), 0, x);
  }

  remove(x: number) {
    const at = lowerBound(this.sorted, x);
    if (this.sorted[at] === x) this.sorted.splice(at, 1);
  }
}
