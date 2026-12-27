import "server-only";
import type { Observation } from "@/lib/types";
import { rowsToObservations } from "@/lib/data/publicSeries";
import { fetchText, parseCsv } from "../http";

/**
 * OECD rate-limits aggressively, so several areas are requested in one call
 * (key like "USA+CHN+G20.M...") and the response is cached as a whole.
 * That combined file is why OECD stays on the server even though it sends CORS.
 */
export async function fetchOecdTable(flow: string, key: string): Promise<Record<string, Observation[]>> {
  // Full-history requests fail with HTTP 500 on the OECD side; 2000+ covers the 20y window.
  const rows = parseCsv(await fetchText(`https://sdmx.oecd.org/public/rest/data/${flow}/${key}?startPeriod=2000-01&format=csvfile`, {}, 12_000));
  const table: Record<string, Observation[]> = {};
  for (const area of new Set(rows.map((r) => r.REF_AREA))) table[area] = rowsToObservations(rows.filter((r) => r.REF_AREA === area));
  if (Object.keys(table).length === 0) throw new Error("OECD returned no rows");
  return table;
}
