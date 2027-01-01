import type { Fact } from "../../domain/catalog";
import type { IndexPoint, Result, SourceId } from "../../domain/types";

export type { Fact };

export interface Reading {
  /** Date of the newest data, as the source gives it. */
  updated?: string | null;
  results?: Record<string, Result[]>;
  facts?: Fact[];
  /** Epoch Capabilities Index over time. */
  index?: IndexPoint[];
}

/**
 * One page or file of a source. Each is read and kept on its own,
 * so a page that fails leaves the other benchmarks as they are.
 */
export interface Reader {
  source: SourceId;
  key: string;
  /** Benchmarks it brings. */
  gives: readonly string[];
  load(): Promise<Reading>;
}
