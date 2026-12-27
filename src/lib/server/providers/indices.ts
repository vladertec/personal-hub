import "server-only";
import * as XLSX from "xlsx";
import type { Observation } from "@/lib/types";
import { fetchBytes, fetchText, parseCsv } from "../http";

/** Research indices that ship as one small file each. */

type Table = Record<string, Observation[]>;

export const serialToIso = (serial: number) => new Date(Math.round((serial - 25569) * 86_400_000)).toISOString().slice(0, 10);
const monthOf = (serial: number) => `${serialToIso(serial).slice(0, 7)}-01`;

async function sheet(url: string, name: string): Promise<Record<string, unknown>[]> {
  const book = XLSX.read(Buffer.from(await fetchBytes(url, {}, 20_000)));
  if (!book.Sheets[name]) throw new Error(`The sheet ${name} is missing: the file layout changed`);
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[name]);
}

const numbers = (rows: Record<string, unknown>[], date: string, value: string): [number, number][] =>
  rows.flatMap((row): [number, number][] => (typeof row[date] === "number" && typeof row[value] === "number" ? [[row[date], row[value]]] : []));

/** Trade Policy Uncertainty, monthly (Caldara, Iacoviello and co-authors). */
export async function fetchTpu(): Promise<Observation[]> {
  const rows = await sheet("https://www.matteoiacoviello.com/tpu_files/tpu_web_latest.xlsx", "TPU_MONTHLY");
  return numbers(rows, "DATE", "TPU").map(([d, v]) => [monthOf(d), Number(v.toFixed(1))]);
}

/**
 * New York Fed yield-curve model. The file dates each probability by the month
 * it is about, twelve months ahead. Here it stands under the month whose yield
 * curve it was calculated from, so the last point is a reading and not a date in
 * the future.
 */
export async function fetchRecessionOdds(): Promise<Observation[]> {
  const rows = await sheet("https://www.newyorkfed.org/medialibrary/media/research/capital_markets/allmonth.xls", "rec_prob");
  return numbers(rows, "Date", "Rec_prob").map(([d, v]) => {
    const about = monthOf(d);
    return [`${Number(about.slice(0, 4)) - 1}${about.slice(4)}`, Number((v * 100).toFixed(1))];
  });
}

/** San Francisco Fed: tone of economic news in US newspapers, daily. */
export async function fetchNewsMood(): Promise<Observation[]> {
  const rows = await sheet("https://www.frbsf.org/wp-content/uploads/news_sentiment_data.xlsx", "Data");
  return numbers(rows, "date", "News Sentiment").map(([d, v]) => [serialToIso(d), Number(v.toFixed(3))]);
}

/**
 * Epoch AI scores every model once. What matters over time is the best one so
 * far, so each month carries the highest score released by its end.
 */
export function frontier(models: { date: string; score: number }[], until: string): Observation[] {
  const sorted = [...models].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (sorted.length === 0) return [];
  const out: Observation[] = [];
  let best = -Infinity;
  let at = 0;
  for (let month = sorted[0].date.slice(0, 7); month <= until.slice(0, 7); month = nextMonth(month)) {
    while (at < sorted.length && sorted[at].date.slice(0, 7) <= month) best = Math.max(best, sorted[at++].score);
    out.push([`${month}-01`, Number(best.toFixed(1))]);
  }
  return out;
}

const nextMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

export async function fetchAiCapability(): Promise<Table> {
  const rows = parseCsv(await fetchText("https://epoch.ai/data/eci_scores.csv", {}, 15_000));
  const models = rows.flatMap((r) => {
    const score = Number(r.eci);
    return r.eci && Number.isFinite(score) && /^\d{4}-\d{2}-\d{2}/.test(r.date ?? "") ? [{ date: r.date.slice(0, 10), score, country: r["Country (of organization)"] ?? "" }] : [];
  });
  if (models.length === 0) throw new Error("Epoch AI: the file layout changed");
  // The file is as new as its newest model. A later month without data must not look measured.
  const until = models.reduce((last, m) => (m.date > last ? m.date : last), "");
  return {
    world: frontier(models, until),
    us: frontier(models.filter((m) => m.country.includes("United States")), until),
    cn: frontier(models.filter((m) => m.country.includes("China")), until),
  };
}
