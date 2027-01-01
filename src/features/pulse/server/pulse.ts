import "server-only";
import { getSeriesEntry } from "@/lib/data/registry";
import { BUILD } from "@/lib/dataVersion";
import { changeBetween, yearEarlier } from "@/lib/observations";
import { cached, HOUR, type Cached } from "@/lib/server/cache";
import { resolveSeries } from "@/lib/server/series";
import type { Observation, SeriesResult } from "@/lib/types";
import { INDICATORS } from "../config/indicators";
import { PULSE_SERIES, SECTORS } from "../config/sectors";
import { WARNING_RULES } from "../config/warnings";
import { leadingSigns } from "../domain/leading";
import { pulseOf } from "../domain/pulse";
import type { Highlight, PulseResponse } from "../domain/pulseResponse";
import { countWarnings, evaluate } from "../domain/warnings";
import { weekly } from "../domain/weekly";

const SPARK_POINTS = 24;
const SPARK_DAYS = { D: 365, W: 365, M: 730, Q: 1826, A: 7305 } as const;

/** Evenly spread points of the recent past, ending with the newest one. */
function spark(obs: Observation[], days: number): Observation[] {
  const from = Date.parse(obs.at(-1)![0].slice(0, 10)) - days * 86_400_000;
  const recent = obs.filter(([d]) => Date.parse(d.slice(0, 10)) >= from);
  const step = (recent.length - 1) / (SPARK_POINTS - 1);
  return step <= 1 ? recent : Array.from({ length: SPARK_POINTS }, (_, i) => recent[Math.round(i * step)]);
}

function highlight(id: string, s: SeriesResult | undefined): Highlight | null {
  const obs = s?.observations ?? [];
  const last = obs.at(-1);
  if (!s || !last) return null;
  const before = s.frequency === "A" ? (obs.at(-2) ?? null) : yearEarlier(obs, s.frequency);
  return { id, date: last[0], value: last[1], yearChange: before && changeBetween(before[1], last[1], s.unit), spark: spark(obs, SPARK_DAYS[s.frequency]) };
}

/** Pure, so tests can run it on made-up series. */
export function buildPulse(series: Record<string, SeriesResult>, today: string): PulseResponse {
  const byWeek = Object.fromEntries(INDICATORS.flatMap(({ id }) => (series[id] ? [[id, weekly(series[id])]] : [])));
  const warnings = WARNING_RULES.map((rule) => evaluate(rule, byWeek[rule.series]));
  const withData = Object.entries(series).filter(([, s]) => s.observations.length > 0);
  const copies = withData.filter(([, s]) => s.stale).map(([, s]) => s.fetchedAt).sort();
  return {
    builtAt: new Date().toISOString(),
    copies: copies.length ? { count: copies.length, total: withData.length, since: copies[0] } : null,
    sectors: SECTORS.map((sector) => ({
      ...pulseOf(sector, series, today),
      warnings: countWarnings(sector.id, warnings),
      highlights: sector.highlights.flatMap((id) => highlight(id, series[id]) ?? []),
    })),
    warnings,
    leading: leadingSigns(INDICATORS, byWeek, today),
    series: Object.fromEntries(withData.map(([id, s]) => [id, { unit: s.unit, frequency: s.frequency }])),
  };
}

/** Every series the pulse reads. */
export const PULSE_IDS = [...new Set([...INDICATORS.map((i) => i.id), ...PULSE_SERIES])];

async function build(): Promise<PulseResponse> {
  const loaded = await Promise.all(PULSE_IDS.map(async (id) => [id, await resolveSeries(getSeriesEntry(id)!.spec)] as const));
  const pulse = buildPulse(Object.fromEntries(loaded), new Date().toISOString().slice(0, 10));
  if (pulse.sectors.every((s) => s.state === "unknown")) throw new Error("No source answered");
  return pulse;
}

/** Recalculated every two hours. A reader never waits for it while a copy of the last day exists. */
export const loadPulse = (): Promise<Cached<PulseResponse>> => cached(`pulse:${BUILD}`, 2 * HOUR, build, { shared: true, swrMs: 26 * HOUR, minAgeMs: HOUR / 6, failMs: 60_000 });
