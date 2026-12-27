import { yearEarlier } from "./observations";
import type { Frequency, Observation } from "./types";

export type Direction = "better" | "worse" | "same";

/** 1: higher is better. -1: lower is better. 0: neither. "target": best near a given value. */
export type Good = 1 | -1 | 0 | "target";

const MINIMUM = 5;

/** The observation to compare with: a year earlier, or the previous one for yearly figures. */
export function yearBefore(obs: Observation[], freq: Frequency): Observation | null {
  if (freq !== "A") return yearEarlier(obs, freq);
  const last = obs.at(-1);
  const before = obs.at(-2);
  return last && before && Number(last[0].slice(0, 4)) - Number(before[0].slice(0, 4)) === 1 ? before : null;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

const DAY = 86_400_000;
const YEAR = 365 * DAY;

/** Changes over a year, taken once a quarter all the way back. By date, because a long daily history arrives with weekly points in its older part. */
function yearlyMoves(obs: Observation[], freq: Frequency, worth: (v: number) => number): number[] {
  const times = obs.map(([d]) => Date.parse(d.slice(0, 10)));
  const at = (ms: number): number | null => {
    let lo = 0;
    let hi = times.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (times[mid] <= ms) lo = mid;
      else hi = mid - 1;
    }
    return times[lo] <= ms && ms - times[lo] < YEAR / 2 ? worth(obs[lo][1]) : null;
  };
  const moves: number[] = [];
  for (let ms = times[times.length - 1]; ms - YEAR >= times[0] - 3 * DAY; ms -= freq === "A" ? YEAR : YEAR / 4) {
    const now = at(ms);
    const before = at(ms - YEAR);
    if (now !== null && before !== null) moves.push(Math.abs(now - before));
  }
  return moves;
}

/**
 * Better, worse or much the same as a year ago. A change below half of the
 * usual yearly change of this same series is called "same", so noise is not
 * reported as news.
 */
export function yearVerdict(obs: Observation[], freq: Frequency, good: Good, target = 0): Direction | null {
  const before = yearBefore(obs, freq);
  if (good === 0 || !before) return null;
  const worth = (v: number) => (good === "target" ? -Math.abs(v - target) : v * good);
  const moves = yearlyMoves(obs, freq, worth);
  if (moves.length < MINIMUM) return null;
  const change = worth(obs.at(-1)![1]) - worth(before[1]);
  return Math.abs(change) < median(moves) / 2 || change === 0 ? "same" : change > 0 ? "better" : "worse";
}
