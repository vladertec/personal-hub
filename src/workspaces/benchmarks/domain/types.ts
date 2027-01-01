import type { AreaId } from "../config/areas";
import type { CompanyId } from "../config/companies";
import type { SourceId } from "../config/sources";

export const EFFORTS = ["none", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof EFFORTS)[number];

/** USD per million tokens. */
export interface Price {
  input: number;
  output: number;
  cached: number | null;
  /** Longer requests cost more from this many tokens on. */
  longFrom?: number;
  longInput?: number;
  longOutput?: number;
}

export interface Model {
  id: string;
  name: string;
  /** The name without the brand, for tight places: "Opus 5.6". */
  short: string;
  company: CompanyId;
  /** Models that replace each other share a line: Opus, Sonnet, Astra, Neon. */
  line: string;
  /** 5.6 for Claude Opus 5.6. Null when the name has no number. */
  version: number | null;
  released: string;
  /** Limited: only chosen customers can use it. */
  access: "open" | "limited";
  retired: boolean;
  /** The newest model of its line in the newest generation of its company. */
  current: boolean;
  price: Price | null;
  context: number | null;
  maxOutput: number | null;
  inputs: string[];
  /** Epoch Capabilities Index with its 90% interval. */
  index?: { value: number; low: number; high: number };
  /** Indices of Artificial Analysis. */
  aa?: { intelligence: number | null; coding: number | null };
  /** Tokens per second and seconds to the first token. */
  speed?: { tokens: number; first: number | null; source: SourceId };
}

/** One published result: a model, its setting and the program it worked in. */
export interface Result {
  model: string;
  value: number;
  low?: number;
  high?: number;
  effort?: Effort;
  harness?: string;
  /** USD per task. */
  cost?: number;
  /** Seconds per task. */
  seconds?: number;
  /** Day of the test, where the source tells it. */
  date?: string;
}

/** One model on the Epoch Capabilities Index, which joins dozens of tests into one scale. */
export interface IndexPoint {
  model: string;
  name: string;
  company: CompanyId;
  date: string;
  value: number;
  low: number;
  high: number;
  limited: boolean;
}

export interface SourceState {
  id: SourceId;
  /** When the hub read it. Null when it never answered. */
  fetchedAt: string | null;
  /** Date of the newest data, as the source gives it. */
  updated: string | null;
  stale: boolean;
  error?: string;
}

export interface Board {
  models: Model[];
  /** Results of every benchmark, the best first. */
  results: Record<string, Result[]>;
  index: IndexPoint[];
  sources: SourceState[];
  fetchedAt: string;
  stale: boolean;
}

export type { AreaId, CompanyId, SourceId };
