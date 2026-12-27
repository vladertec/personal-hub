import "server-only";
import { toIsoDate } from "@/lib/data/publicSeries";
import type { Observation } from "@/lib/types";
import { fetchBytes, splitCsvLine } from "../http";
import { unzipFirst } from "../zip";
import type { BisFile } from "./specs";

/** Areas used by the dashboards. The files cover far more, back to the 17th century. */
const AREAS = new Set(["US", "XM", "CN", "JP", "GB", "IN", "SE", "DE", "FR", "ES", "IT", "NL", "NO", "DK", "FI", "CA", "AU", "KR", "CH", "BR", "5R", "4T"]);
const FROM_YEAR = 1960;

/**
 * BIS publishes every dataset as one zipped CSV with a column per period.
 * This is the same data as its SDMX API, on static hosting that stays up when
 * the API does not. Returned as { "Q:SE:H": observations }.
 */
export async function fetchBisTable(file: BisFile): Promise<Record<string, Observation[]>> {
  const bytes = await fetchBytes(`https://data.bis.org/static/bulk/WS_${file}_csv_col.zip`, {}, 20_000);
  const lines = unzipFirst(Buffer.from(bytes)).toString("utf8").split(/\r?\n/);
  const header = splitCsvLine(lines[0]);
  const keyColumn = header.indexOf("Series");
  if (keyColumn < 0) throw new Error(`BIS ${file}: the file layout changed`);

  // Monthly rows only use the month columns, so the thousands of daily ones are skipped.
  const periods = header
    .map((name, index) => ({ name: name.trim(), index }))
    .filter((p) => p.index > keyColumn && /^\d{4}(-Q\d|-\d{2})?$/.test(p.name) && Number(p.name.slice(0, 4)) >= FROM_YEAR);

  const table: Record<string, Observation[]> = {};
  for (const line of lines.slice(1)) {
    const freq = line[0];
    if ((freq !== "M" && freq !== "Q") || line[1] !== ",") continue;
    const cells = splitCsvLine(line);
    const key = cells[keyColumn];
    if (!key || !AREAS.has(key.split(":")[1])) continue;
    const observations: Observation[] = [];
    for (const { name, index } of periods) {
      const raw = cells[index];
      if (!raw || raw === "NaN") continue;
      const value = Number(raw);
      if (Number.isFinite(value)) observations.push([toIsoDate(name), Number(value.toFixed(4))]);
    }
    if (observations.length) table[key] = observations;
  }
  return table;
}
