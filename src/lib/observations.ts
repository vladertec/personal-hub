import type { Frequency, Observation } from "./types";

/** Units that are already a rate or a balance: their change is a difference in points, not a percentage. */
export function changesInPoints(unit: string): boolean {
  return /%|\bpp\b|balance|deviation|= 100\b(?!%)|0 = |0 to 1|children|years|°C|score|scale/i.test(unit);
}

/** A scale of its own, such as "index, 2010 = 100". Its name helps on a chart and only fills space next to a number. */
export const isScale = (unit: string): boolean => /^index|^score|=|standard deviation/.test(unit);

export function changeBetween(from: number, to: number, unit: string): number | null {
  if (changesInPoints(unit)) return to - from;
  return from > 0 ? (to / from - 1) * 100 : null;
}

/** Change from the first point of a window to the last, in percent. */
export const windowChange = (points: Observation[]): number | null => (points.length > 1 && points[0][1] > 0 ? (points[points.length - 1][1] / points[0][1] - 1) * 100 : null);

/** Days without a value after which a line should stop and start again. Below that, missing dates are joined. */
const LONG_GAP: Record<Frequency, number> = { D: 60, W: 120, M: 250, Q: 650, A: 1500 };

/** Points for a line chart, with an empty one inside every long gap: a straight line there would be an invention. */
export function withGaps(points: Observation[], freq: Frequency): [string, number | null][] {
  const out: [string, number | null][] = [];
  points.forEach((point, i) => {
    const before = i > 0 ? Date.parse(points[i - 1][0]) : null;
    if (before !== null && Date.parse(point[0]) - before > LONG_GAP[freq] * 86_400_000) out.push([new Date((before + Date.parse(point[0])) / 2).toISOString().slice(0, 10), null]);
    out.push(point);
  });
  return out;
}

/** The observation closest to one year before the last one, if there is one within the series' own spacing. */
export function yearEarlier(obs: Observation[], freq: Frequency): Observation | null {
  const last = obs.at(-1);
  if (!last || freq === "A") return null;
  const target = Date.parse(last[0].slice(0, 10)) - 365 * 86_400_000;
  const slack = { D: 7, W: 8, M: 16, Q: 46 }[freq] * 86_400_000;
  let best: Observation | null = null;
  let gap = Infinity;
  for (let i = obs.length - 2; i >= 0; i--) {
    const distance = Math.abs(Date.parse(obs[i][0].slice(0, 10)) - target);
    if (distance < gap) {
      gap = distance;
      best = obs[i];
    } else if (Date.parse(obs[i][0].slice(0, 10)) < target) break;
  }
  return gap <= slack ? best : null;
}

function csvCell(text: string): string {
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One row per date, one column per series. A date a series does not have stays empty. */
export function toCsv(series: { name: string; unit: string; points: Observation[] }[]): string {
  const maps = series.map((s) => new Map(s.points));
  const dates = [...new Set(series.flatMap((s) => s.points.map(([d]) => d)))].sort();
  const head = ["date", ...series.map((s) => csvCell(`${s.name} (${s.unit})`))].join(",");
  return [head, ...dates.map((d) => [d, ...maps.map((m) => m.get(d) ?? "")].join(","))].join("\n");
}

export function downloadText(name: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Sum of twelve consecutive months. A gap in the months gives no value, not a smaller sum. */
export function trailingSum(obs: Observation[]): Observation[] {
  const index = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
  const out: Observation[] = [];
  for (let i = 11; i < obs.length; i++) {
    const window = obs.slice(i - 11, i + 1);
    if (index(window[11][0]) - index(window[0][0]) !== 11) continue;
    out.push([obs[i][0], Number(window.reduce((sum, [, v]) => sum + v, 0).toFixed(3))]);
  }
  return out;
}
