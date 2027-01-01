import type { Observation, SeriesResult } from "@/lib/types";
import { getIndicator } from "../config/indicators";
import type { SectorId } from "../config/sectors";
import type { WarningRule } from "../config/warnings";
import { drawdown, trailingRank, yearChange } from "./measure";

export interface WarningState {
  rule: string;
  sector: SectorId;
  /** Missing and old data is shown as such. It never counts as calm. */
  status: "on" | "off" | "missing" | "old";
  /** First date of the current stretch, on or off. */
  since: string | null;
}

function readingsOf(rule: WarningRule, { observations, frequency }: SeriesResult): Observation[] {
  switch (rule.read) {
    case "yoy":
      return yearChange(observations, frequency, getIndicator(rule.series)?.change ?? "pct");
    case "drawdown":
      return drawdown(observations);
    case "rank":
      return trailingRank(observations);
    case "value":
      return observations;
  }
}

export function evaluate(rule: WarningRule, series: SeriesResult | undefined): WarningState {
  const readings = series ? readingsOf(rule, series) : [];
  if (!series || readings.length === 0) return { rule: rule.id, sector: rule.sector, status: "missing", since: null };
  const fires = ([, value]: Observation) => (rule.op === "above" ? value >= rule.threshold : value <= rule.threshold);
  const on = fires(readings[readings.length - 1]);
  let start = readings.length - 1;
  while (start > 0 && fires(readings[start - 1]) === on) start--;
  return { rule: rule.id, sector: rule.sector, status: series.freshness === "outdated" ? "old" : on ? "on" : "off", since: readings[start][0] };
}
