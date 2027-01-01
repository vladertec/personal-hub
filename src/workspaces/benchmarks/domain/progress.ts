import type { CompanyId } from "../config/companies";
import { blended } from "./catalog";
import { bestOf, modelMap } from "./rank";
import type { Board, Model } from "./types";

export interface Reign {
  company: CompanyId;
  model: string;
  name: string;
  value: number;
  from: string;
  /** Null while it still leads. */
  to: string | null;
}

/** A result at the release day of its model. */
export interface Point {
  model: string;
  name: string;
  company: CompanyId;
  date: string;
  value: number;
  low?: number;
  high?: number;
  limited?: boolean;
}

/** Who held the record, one entry per record. A record of the same day belongs to the better result. */
export function reigns(points: Point[]): Reign[] {
  const list: Reign[] = [];
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date) || b.value - a.value);
  for (const p of sorted) {
    const last = list.at(-1);
    if (last && p.value <= last.value) continue;
    if (last) last.to = p.date;
    list.push({ company: p.company, model: p.model, name: p.name, value: p.value, from: p.date, to: null });
  }
  return list;
}

/** The same record holders joined into periods of one company. */
export function periods(list: Reign[]): (Pick<Reign, "company" | "from" | "to"> & { records: Reign[] })[] {
  const out: (Pick<Reign, "company" | "from" | "to"> & { records: Reign[] })[] = [];
  for (const r of list) {
    const last = out.at(-1);
    if (last?.company === r.company) {
      last.to = r.to;
      last.records.push(r);
    } else out.push({ company: r.company, from: r.from, to: r.to, records: [r] });
  }
  return out.filter((p) => p.from !== p.to);
}

/** Points of a benchmark at the release day of each model. The day of the test says little about progress. */
export function byRelease(board: Pick<Board, "models" | "results">, id: string): Point[] {
  const models = modelMap(board.models);
  return [...bestOf(board.results[id] ?? []).values()].flatMap((r) => {
    const m = models.get(r.model);
    return m ? [{ model: m.id, name: m.name, company: m.company, date: m.released, value: r.value, low: r.low, high: r.high, limited: m.access === "limited" }] : [];
  });
}

/** Best value so far on every day when a company set a new record of its own. */
export function recordLine(points: Point[]): Point[] {
  const line: Point[] = [];
  for (const p of [...points].sort((a, b) => a.date.localeCompare(b.date) || b.value - a.value)) if (!line.length || p.value > line.at(-1)!.value) line.push(p);
  return line;
}

export interface CheapPoint {
  date: string;
  price: number;
  model: Model;
}

/** The lowest price of at least this level of the index, day by day. Prices are the ones in force today. */
export function cheapestAt(models: Model[], level: number): CheapPoint[] {
  const line: CheapPoint[] = [];
  const able = models.filter((m) => m.price && m.index && m.index.value >= level && m.access === "open").sort((a, b) => a.released.localeCompare(b.released) || blended(a.price!) - blended(b.price!));
  for (const m of able) {
    const price = blended(m.price!);
    if (!line.length || price < line.at(-1)!.price) line.push({ date: m.released, price, model: m });
  }
  return line;
}

/** Models that nobody beats in both result and price. */
export function frontier<T>(list: T[], cost: (item: T) => number, value: (item: T) => number): T[] {
  const line: T[] = [];
  for (const item of [...list].sort((a, b) => cost(a) - cost(b) || value(b) - value(a))) if (!line.length || value(item) > value(line.at(-1)!)) line.push(item);
  return line;
}
