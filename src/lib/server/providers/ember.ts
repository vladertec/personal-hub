import "server-only";
import type { Observation } from "@/lib/types";
import { fetchText, splitCsvLine } from "../http";

const POWER_URL = "https://files.ember-energy.org/public-downloads/generation/outputs/release_generation_monthly_global.csv";
const EV_URL = "https://storage.googleapis.com/emb-prod-bkt-publicdata/public-downloads/transport/outputs/monthly_ev_sales.csv";

const AREAS = ["World", "United States", "China", "EU", "Sweden", "Ukraine"];

type Table = Record<string, Observation[]>;

function push(table: Table, key: string, date: string, raw: string | undefined) {
  if (raw === undefined || raw === "") return;
  const value = Number(raw);
  if (Number.isFinite(value)) (table[key] ??= []).push([date, value]);
}

function finish(table: Table): Table {
  for (const rows of Object.values(table)) rows.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return table;
}

/** Walks a large CSV line by line and only splits the rows whose area is needed. */
function* rowsFor(text: string, areas: string[]): Generator<Record<string, string>> {
  let from = text.indexOf("\n") + 1;
  const header = splitCsvLine(text.slice(0, from).trim());
  while (from < text.length) {
    let to = text.indexOf("\n", from);
    if (to < 0) to = text.length;
    if (areas.some((area) => text.startsWith(`${area},`, from) || text.startsWith(`"${area}",`, from))) {
      const cells = splitCsvLine(text.slice(from, to).replace(/\r$/, ""));
      yield Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ""]));
    }
    from = to + 1;
  }
}

function assertColumns(text: string, names: string[], what: string) {
  const header = splitCsvLine(text.slice(0, text.indexOf("\n")).trim());
  const missing = names.filter((n) => !header.includes(n));
  if (missing.length) throw new Error(`${what}: the file no longer has ${missing.join(", ")}`);
}

/** Monthly electricity demand. The file is 30 MB, so only the dashboard rows are kept and cached. */
export async function fetchEmberPower(): Promise<Table> {
  const text = await fetchText(POWER_URL, {}, 40_000);
  assertColumns(text, ["Area", "Date", "Electricity source", "Generation (TWh)"], "Ember electricity");
  const table: Table = {};
  for (const row of rowsFor(text, AREAS)) if (row["Electricity source"] === "Demand") push(table, row.Area, row.Date, row["Generation (TWh)"]);
  return finish(table);
}

/** Share of new cars that can be plugged in (battery electric and plug-in hybrid). */
export async function fetchEmberEv(): Promise<Table> {
  const text = await fetchText(EV_URL, {}, 30_000);
  assertColumns(text, ["Area", "Date", "Drivetrain", "Share of registrations (%)", "Rolling 12-month share of registrations (%)"], "Ember EV sales");
  const table: Table = {};
  for (const row of rowsFor(text, AREAS)) {
    if (!row.Drivetrain.startsWith("Electric vehicle")) continue;
    push(table, `${row.Area}|share`, row.Date, row["Share of registrations (%)"]);
    push(table, `${row.Area}|share12`, row.Date, row["Rolling 12-month share of registrations (%)"]);
  }
  return finish(table);
}
