import type { Frequency, Observation } from "@/lib/types";
import type { SectorId } from "../config/sectors";
import type { LeadingSign } from "./leading";
import type { Pulse } from "./pulse";
import type { WarningState } from "./warnings";

/** A key number on a sector card. */
export interface Highlight {
  id: string;
  date: string;
  value: number;
  /** Change over a year, in percent for prices and in the unit for rates. Null without a comparable value. */
  yearChange: number | null;
  /** Up to 24 points for a small chart. */
  spark: Observation[];
}

export interface SectorView extends Omit<Pulse, "id"> {
  id: SectorId;
  warnings: { on: number; known: number };
  highlights: Highlight[];
}

/** What a page needs to write a number of a series. */
export interface SeriesMeta {
  unit: string;
  frequency: Frequency;
}

/** Everything the overview and the page headers show, calculated once on the server. */
export interface PulseResponse {
  builtAt: string;
  /** How many of the series came from the last good copy, because their source did not answer, and the date of the oldest one. */
  copies: { count: number; total: number; since: string } | null;
  sectors: SectorView[];
  warnings: WarningState[];
  leading: LeadingSign[];
  series: Record<string, SeriesMeta>;
}
