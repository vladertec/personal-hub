import type { Price } from "./types";

export interface Usage {
  /** Requests a day. */
  requests: number;
  /** Tokens of one request. */
  input: number;
  output: number;
  /** Part of the input that is read from the cache, 0 to 1. */
  cached: number;
}

const DAYS = 30;

/** USD for thirty days. A request above the limit of the maker is charged at its long price as a whole. */
export function monthly(price: Price, use: Usage): number {
  const long = price.longFrom != null && use.input > price.longFrom;
  const input = long ? price.longInput ?? price.input : price.input;
  const output = long ? price.longOutput ?? price.output : price.output;
  // Without a price for cached input the whole input is charged.
  const cached = price.cached == null ? input : price.cached * (input / price.input);
  const tokens = use.requests * DAYS;
  return (tokens * (use.input * (1 - use.cached) * input + use.input * use.cached * cached + use.output * output)) / 1e6;
}

/** Typical days. An agent sends its whole history with every step, so most of its input comes from the cache. */
export const HABITS = {
  chat: { requests: 60, input: 6_000, output: 700, cached: 0.5 },
  agent: { requests: 400, input: 90_000, output: 1_200, cached: 0.9 },
  batch: { requests: 5_000, input: 3_000, output: 300, cached: 0 },
} satisfies Record<string, Usage>;
export type Habit = keyof typeof HABITS;
