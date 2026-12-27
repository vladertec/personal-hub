import "server-only";
import * as XLSX from "xlsx";
import type { Observation } from "@/lib/types";
import { fetchBytes, fetchJson, fetchText, parseCsv } from "../http";

const FRED_BUDGET_MS = 5_000;

/**
 * With FRED_API_KEY the official API answers. Without a key the public CSV download does, which
 * may turn a hosting platform away: a short wait then leads to the last good copy.
 */
export async function fetchFred(id: string): Promise<Observation[]> {
  const init = { headers: { "User-Agent": "personal-hub/1.0" } };
  const key = process.env.FRED_API_KEY;
  if (key) {
    const query = new URLSearchParams({ series_id: id, api_key: key, file_type: "json" });
    const { observations } = await fetchJson<{ observations: { date: string; value: string }[] }>(`https://api.stlouisfed.org/fred/series/observations?${query}`, init);
    return fredRows(observations.map((o) => [o.date, o.value]));
  }
  const rows = parseCsv(await fetchText(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`, init, FRED_BUDGET_MS));
  return fredRows(rows.map((r) => [r.observation_date, r[id]]));
}

/** A missing value is an empty field in the download and a dot in the API. */
function fredRows(rows: [date?: string, value?: string][]): Observation[] {
  return rows.flatMap(([date, value]): Observation[] => (date && value && value !== "." && Number.isFinite(Number(value)) ? [[date, Number(value)]] : []));
}

/** Caldara & Iacoviello Geopolitical Risk index (monthly XLS export). */
export async function fetchGprTable(): Promise<Record<string, Observation[]>> {
  const bytes = await fetchBytes("https://www.matteoiacoviello.com/gpr_files/data_gpr_export.xls", {}, 15_000);
  const wb = XLSX.read(Buffer.from(bytes));
  const rows = XLSX.utils.sheet_to_json<Record<string, number>>(wb.Sheets[wb.SheetNames[0]]);

  const table: Record<string, Observation[]> = {};
  for (const row of rows) {
    if (typeof row.month !== "number") continue;
    // Excel serial date -> ISO date
    const date = new Date(Math.round((row.month - 25569) * 86400000)).toISOString().slice(0, 10);
    for (const [col, v] of Object.entries(row)) {
      if (!/^(GPR|GPRT|GPRA|GPRC_[A-Z]{3})$/.test(col) || typeof v !== "number") continue;
      (table[col] ??= []).push([date, v]);
    }
  }
  return table;
}

