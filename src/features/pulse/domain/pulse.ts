import { availableOn } from "@/lib/freshness";
import { mean, median, percentileRank, SortedWindow } from "@/lib/stats";
import type { Frequency, Observation, SeriesResult } from "@/lib/types";
import type { Member, Sector, SectorId } from "../config/sectors";
import { drawdown, yearChange } from "./measure";

/**
 * Sector verdicts.
 *
 * 1. Every member is read once a month as it was known on that day, and ranked
 *    against its own ten years before. 100 is the healthy end.
 * 2. The sector value is the plain average of its members. Its own rank among
 *    its last ten years is the score: 70 means healthier than in 70% of months.
 * 3. Direction is the change over three months, counted only when it is larger
 *    than the sector's usual one. A change against the half year before it is a
 *    possible turning point.
 * Nothing in a past month uses data that was published later.
 */

export type PulseState = "improving" | "worsening" | "stable" | "turning-up" | "turning-down" | "unknown";
type Move = 1 | 0 | -1;

export interface Pulse {
  id: SectorId;
  state: PulseState;
  /** 0 to 100. Null while there is too little history to compare with. */
  score: number | null;
  /** Years of its own past the score compares with. Ten where the history allows it. */
  years: number;
}

const DAY = 86_400_000;
const YEARS = 10;
const MONTHS_BACK = 360;
const WINDOW = YEARS * 12;
const MIN_RANKED = 36;
const MIN_MEMBERS = 3;
const SPAN = 3;
/** A series that has said nothing for this long has no say. Quarterly data is naturally older. */
const MAX_AGE_DAYS: Record<Frequency, number> = { D: 30, W: 45, M: 160, Q: 290, A: 900 };
/** Fast series are averaged over this many days, so one bad session does not move a sector. */
const SMOOTH_DAYS: Partial<Record<Frequency, number>> = { D: 14, W: 28 };

function memberReadings(series: SeriesResult, member: Member): Observation[] {
  const { observations: obs, frequency } = series;
  if (member.read === "yoy") return yearChange(obs, frequency, "pct");
  if (member.read === "drawdown") return drawdown(obs);
  if (member.read === "target") return obs.map(([d, v]) => [d, Math.abs(v - (member.target ?? 0))]);
  return obs;
}

/** The same day of the month, going back from today. Oldest first. */
export function monthlyDates(today: string, count = MONTHS_BACK): string[] {
  const [y, m, d] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i;
    const lastDay = new Date(Date.UTC(y, m - back, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1 - back, Math.min(d, lastDay))).toISOString().slice(0, 10);
  });
}

/** What a reader could have known on each date, averaged over the last days for fast series. */
export function knownAt(series: Pick<SeriesResult, "frequency" | "lag">, readings: Observation[], dates: string[]): (number | null)[] {
  const { frequency, lag } = series;
  const smooth = SMOOTH_DAYS[frequency];
  let at = -1;
  return dates.map((date) => {
    while (at + 1 < readings.length && availableOn(readings[at + 1][0], frequency, lag) <= date) at++;
    if (at < 0) return null;
    const newest = Date.parse(readings[at][0].slice(0, 10));
    if (Date.parse(date) - newest > (MAX_AGE_DAYS[frequency] + Math.max(0, lag ?? 0)) * DAY) return null;
    if (!smooth) return readings[at][1];
    let sum = 0;
    let n = 0;
    for (let i = at; i >= 0 && newest - Date.parse(readings[i][0].slice(0, 10)) < smooth * DAY; i--) {
      sum += readings[i][1];
      n++;
    }
    return sum / n;
  });
}

/** Rank of each value among the ten years before it. */
export function rankBefore(values: (number | null)[], minimum = MIN_RANKED): (number | null)[] {
  const window = new SortedWindow();
  return values.map((v, i) => {
    const old = values[i - WINDOW];
    if (old != null) window.remove(old);
    const rank = v === null || window.sorted.length < minimum ? null : percentileRank(window.sorted, v);
    if (v !== null) window.add(v);
    return rank;
  });
}

/** Average change of the members that exist at both ends, so a new member is never read as a move. */
function matchedChange(members: (number | null)[][], from: number, to: number): number | null {
  if (from < 0) return null;
  const moves = members.flatMap((m) => (m[from] == null || m[to] == null ? [] : [m[to]! - m[from]!]));
  return moves.length >= MIN_MEMBERS ? mean(moves) : null;
}

/** Usual size of a change: the median of the ten years before. */
function usualSize(changes: (number | null)[], at: number): number | null {
  const past = changes.slice(Math.max(0, at - WINDOW), at).filter((x): x is number => x !== null).map(Math.abs);
  return past.length >= 24 ? median(past) : null;
}

function moveOf(change: number | null, usual: number | null): Move | null {
  if (change === null || usual === null) return null;
  return Math.abs(change) < usual || change === 0 ? 0 : change > 0 ? 1 : -1;
}

function stateOf(now: Move | null, before: Move | null): PulseState {
  if (now === null) return "unknown";
  if (now === 0) return "stable";
  if (before === -now) return now > 0 ? "turning-up" : "turning-down";
  return now > 0 ? "improving" : "worsening";
}

export function pulseOf(sector: Sector, series: Record<string, SeriesResult>, today: string): Pulse {
  const dates = monthlyDates(today);
  const now = dates.length - 1;
  const members = sector.members.map((member) => {
    const s = series[member.series];
    if (!s?.observations.length) return dates.map(() => null);
    const higherIsBetter = member.good > 0;
    return rankBefore(knownAt(s, memberReadings(s, member), dates)).map((r) => (r === null ? null : higherIsBetter ? r : 100 - r));
  });
  const total = members.length;
  const composite = dates.map((_, i) => {
    const values = members.flatMap((m) => m[i] ?? []);
    return values.length >= MIN_MEMBERS && values.length * 2 >= total ? mean(values) : null;
  });
  const scores = rankBefore(composite);

  const change = dates.map((_, i) => matchedChange(members, i - SPAN, i));
  const earlier = dates.map((_, i) => matchedChange(members, i - 9, i - SPAN));
  const move = moveOf(change[now], usualSize(change, now));
  const trend = moveOf(earlier[now], usualSize(earlier, now));
  const score = scores[now];
  return {
    id: sector.id,
    state: score === null ? "unknown" : stateOf(move, trend),
    score: score === null ? null : Math.round(score),
    years: Math.min(YEARS, Math.round(composite.slice(0, now).filter((v) => v !== null).length / 12)),
  };
}

/** Five plain levels. A score in between is not more exact than this. */
export type Level = 1 | 2 | 3 | 4 | 5;
export const levelOf = (score: number): Level => (score < 20 ? 1 : score < 40 ? 2 : score < 60 ? 3 : score < 80 ? 4 : 5);
