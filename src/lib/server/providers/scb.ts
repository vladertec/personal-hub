import "server-only";
import { fetchJson } from "../http";
import type { Observation } from "@/lib/types";
import { toIsoDate } from "@/lib/data/publicSeries";

interface JsonStat {
  id: string[];
  size: number[];
  value: (number | null)[];
  dimension: Record<string, { category: { index: Record<string, number> } }>;
}

export interface ScbTable {
  /** Periods in order, as SCB writes them: 2025, 2026K3. */
  times: string[];
  /** One cell. Every dimension with more than one chosen value has to be named. */
  at: (codes: Record<string, string>) => number | null;
}

/** Reads one table of Statistics Sweden. `*` asks for every value, `top(2)` for the last two. */
export async function fetchScb(table: string, choose: Record<string, string>): Promise<ScbTable> {
  const query = new URLSearchParams({ lang: "en", outputFormat: "json-stat2" });
  for (const [name, codes] of Object.entries(choose)) query.set(`valueCodes[${name}]`, codes);
  const json = await fetchJson<JsonStat>(`https://api.scb.se/ov0104/v2beta/api/v2/tables/${table}/data?${query}`, {}, 15_000);
  const positions = json.id.map((name) => json.dimension[name].category.index);
  return {
    times: Object.entries(positions[json.id.indexOf("Tid")]).sort((a, b) => a[1] - b[1]).map(([code]) => code),
    at: (codes) => {
      let index = 0;
      for (const [i, name] of json.id.entries()) {
        const position = codes[name] === undefined && json.size[i] === 1 ? 0 : positions[i][codes[name]];
        if (position === undefined) return null;
        index = index * json.size[i] + position;
      }
      return json.value[index] ?? null;
    },
  };
}

/** A quarterly or yearly line out of a table. */
export const scbLine = (table: ScbTable, codes: Record<string, string>): Observation[] =>
  table.times.flatMap((time): Observation[] => {
    const value = table.at({ ...codes, Tid: time });
    return value === null ? [] : [[toIsoDate(time.replace("K", "-Q")), value]];
  });
