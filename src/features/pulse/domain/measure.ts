import { percentileRank, SortedWindow } from "@/lib/stats";
import type { Frequency, Observation } from "@/lib/types";

const DAY = 86_400_000;
const at = (date: string) => Date.parse(date.slice(0, 10));

/** Allowed distance from the exact date one period back. */
const SLACK: Record<Frequency, number> = { D: 5, W: 6, M: 10, Q: 20, A: 40 };

/** Change against the observation `days` earlier, matched by date and not by position. */
export function changeOver(obs: Observation[], freq: Frequency, days: number, kind: "diff" | "pct"): Observation[] {
  const out: Observation[] = [];
  const times = obs.map(([d]) => at(d));
  let j = 0;
  for (let i = 0; i < obs.length; i++) {
    const target = times[i] - days * DAY;
    while (j + 1 < i && Math.abs(times[j + 1] - target) <= Math.abs(times[j] - target)) j++;
    if (j >= i || Math.abs(times[j] - target) > SLACK[freq] * DAY) continue;
    const before = obs[j][1];
    if (kind === "diff") out.push([obs[i][0], obs[i][1] - before]);
    else if (before > 0) out.push([obs[i][0], (obs[i][1] / before - 1) * 100]);
  }
  return out;
}

export const yearChange = (obs: Observation[], freq: Frequency, kind: "diff" | "pct") => changeOver(obs, freq, 365, kind);

/** Percentage below the highest value of the previous year. Zero at a new high. */
export function drawdown(obs: Observation[]): Observation[] {
  const out: Observation[] = [];
  /** Positions with falling values: the first one is always the current maximum. */
  const queue: number[] = [];
  for (let i = 0; i < obs.length; i++) {
    const from = at(obs[i][0]) - 365 * DAY;
    while (queue.length && at(obs[queue[0]][0]) < from) queue.shift();
    while (queue.length && obs[queue[queue.length - 1]][1] <= obs[i][1]) queue.pop();
    queue.push(i);
    const top = obs[queue[0]][1];
    if (top > 0 && at(obs[0][0]) <= from) out.push([obs[i][0], (obs[i][1] / top - 1) * 100]);
  }
  return out;
}

/** Rank of each value among the `years` before it, 0 to 100. The value itself is not in its own comparison. */
export function trailingRank(obs: Observation[], years = 10, minimum = 36): Observation[] {
  const window = new SortedWindow();
  const out: Observation[] = [];
  let first = 0;
  for (let i = 0; i < obs.length; i++) {
    const from = at(obs[i][0]) - years * 365.25 * DAY;
    while (first < i && at(obs[first][0]) < from) window.remove(obs[first++][1]);
    if (window.sorted.length >= minimum) out.push([obs[i][0], percentileRank(window.sorted, obs[i][1])]);
    window.add(obs[i][1]);
  }
  return out;
}
