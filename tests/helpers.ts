import type { Frequency, Observation, SeriesResult } from "@/lib/types";

export function series(observations: Observation[], frequency: Frequency = "M", lag = 0): SeriesResult {
  return { id: "x", label: "x", unit: "u", frequency, geography: "World", source: { name: "s", url: "https://example.org" }, observations, fetchedAt: "2026-01-01T00:00:00Z", stale: false, freshness: "current", lag };
}

/** One value a month, starting with the month of `from`. */
export function months(from: string, values: number[]): Observation[] {
  const [year, month] = from.split("-").map(Number);
  return values.map((v, i) => [new Date(Date.UTC(year, month - 1 + i, 1)).toISOString().slice(0, 10), v]);
}

/** Repeatable noise between -1 and 1. */
export function noise(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return (state / 4294967296) * 2 - 1;
  };
}
