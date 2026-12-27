import type { Observation } from "@/lib/types";

export type Trend = "up" | "down" | "mixed" | "short";
export type Cross = "golden" | "death" | null;

export function sma(values: number[], n: number): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= n) sum -= values[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

/** Wilder RSI. The first value sits on bar `n` (after `n` changes). */
export function rsi(values: number[], n = 14): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  if (values.length <= n) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= n; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  gain /= n;
  loss /= n;
  const write = (g: number, l: number, i: number) => {
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  };
  write(gain, loss, n);
  for (let i = n + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    gain = (gain * (n - 1) + (d > 0 ? d : 0)) / n;
    loss = (loss * (n - 1) + (d < 0 ? -d : 0)) / n;
    write(gain, loss, i);
  }
  return out;
}

export function windowReturn(points: Observation[]): number | null {
  let first: number | null = null;
  let last: number | null = null;
  for (const [, v] of points) {
    if (!(v > 0)) continue;
    if (first == null) first = v;
    last = v;
  }
  if (first == null || last == null) return null;
  let n = 0;
  for (const [, v] of points) if (v > 0) n += 1;
  if (n < 2) return null;
  return (last / first - 1) * 100;
}

export function realizedVol(values: number[], barsPerYear: number): { annualized: number | null; samples: number } {
  const rets: number[] = [];
  for (let i = 1; i < values.length; i++) {
    const a = values[i - 1];
    const b = values[i];
    if (a > 0 && b > 0) rets.push(Math.log(b / a));
  }
  if (rets.length < 8) return { annualized: null, samples: rets.length };
  const mean = rets.reduce((s, x) => s + x, 0) / rets.length;
  const variance = rets.reduce((s, x) => s + (x - mean) ** 2, 0) / (rets.length - 1);
  return { annualized: Math.sqrt(variance) * Math.sqrt(barsPerYear) * 100, samples: rets.length };
}

export function rollingVol(values: number[], barsPerYear: number, n = 30): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  for (let i = n; i < values.length; i++) {
    out[i] = realizedVol(values.slice(i - n, i + 1), barsPerYear).annualized;
  }
  return out;
}

export function trendAt(price: number, ma50: number | null, ma200: number | null): Trend {
  if (ma50 == null || ma200 == null) return "short";
  if (price > ma50 && ma50 > ma200) return "up";
  if (price < ma50 && ma50 < ma200) return "down";
  return "mixed";
}

/** A cross of MA50 and MA200 within the last five bars. */
export function recentCross(ma50: (number | null)[], ma200: (number | null)[]): Cross {
  const i = ma50.length - 1;
  if (i < 1 || ma50[i] == null || ma200[i] == null) return null;
  const now = Math.sign(ma50[i]! - ma200[i]!);
  if (now === 0) return null;
  for (let j = i - 1; j >= Math.max(0, i - 5); j--) {
    if (ma50[j] == null || ma200[j] == null) continue;
    const prev = Math.sign(ma50[j]! - ma200[j]!);
    if (prev === 0 || prev === now) return null;
    return prev < 0 ? "golden" : "death";
  }
  return null;
}
