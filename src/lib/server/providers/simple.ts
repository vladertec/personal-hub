import "server-only";
import * as XLSX from "xlsx";
import type { Observation } from "@/lib/types";
import { fetchBytes, fetchText, parseCsv } from "../http";

/**
 * FRED public CSV download (no API key needed). FRED blocks browser-like
 * user agents on this endpoint, so a plain client UA is sent.
 */
export async function fetchFred(id: string): Promise<Observation[]> {
  const text = await fetchText(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`, {
    headers: { "User-Agent": "personal-hub/1.0" },
  });
  const rows = parseCsv(text);
  const out: Observation[] = [];
  for (const r of rows) {
    const date = r.observation_date ?? r.DATE;
    const v = Number(r[id]);
    if (date && r[id] !== "." && r[id] !== "" && Number.isFinite(v)) out.push([date, v]);
  }
  return out;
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

