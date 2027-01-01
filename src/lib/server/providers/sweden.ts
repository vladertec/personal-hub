import "server-only";
import * as XLSX from "xlsx";
import type { Observation } from "@/lib/types";
import { fetchBytes, fetchText } from "../http";
import { openBook } from "../workbook";
import { fetchScb, scbLine } from "./scb";

/** Unemployment rate of the Labour Force Survey for the country (00) and Stockholm county (01), by quarter. */
export async function fetchJobless(): Promise<Record<string, Observation[]>> {
  const table = await fetchScb("TAB2923", { Region: "00,01", Arbetskraftstillh: "ALÖS", Kon: "1+2", ContentsCode: "AM0401VB", Tid: "*" });
  return { "00": scbLine(table, { Region: "00" }), "01": scbLine(table, { Region: "01" }) };
}

const AF = "https://arbetsformedlingen.se";
/** Telecom, and IT services. The two rows cover the same companies in both versions of the classification. */
const IT_ROWS = ["61", "62-63"];

/**
 * People given notice of redundancy, by industry. The file gets a new address every
 * month, so it is looked up on the page that lists it. Each sheet covers some years;
 * where two overlap, the later one follows the current classification.
 */
export async function fetchItNotices(): Promise<Observation[]> {
  const page = await fetchText(`${AF}/statistik/sok-statistik/tidigare-statistik-tidsserier`, {}, 15_000);
  const link = page.match(/\/download\/[^"\s]*\/web-varsel-bransch-\d{6}-\d{4}-\d{2}\.xlsx/)?.[0];
  if (!link) throw new Error("Arbetsförmedlingen: no workbook with notices on the page");
  const book = openBook(await fetchBytes(`${AF}${link}`, {}, 20_000));
  const people = new Map<string, number>();
  for (const name of book.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(book.Sheets[name], { header: 1, raw: true });
    const head = rows.find((row) => row[0] === "SNI_KOD");
    const chosen = rows.filter((row) => IT_ROWS.includes(String(row[0])));
    if (!head || chosen.length !== IT_ROWS.length) continue;
    head.forEach((month, i) => {
      // An empty cell means that nobody was given notice.
      if (/^\d{4}-\d{2}$/.test(String(month))) people.set(`${month}-01`, chosen.reduce((sum, row) => sum + (Number(row[i]) || 0), 0));
    });
  }
  if (people.size === 0) throw new Error("Arbetsförmedlingen: unknown layout of the notices");
  return [...people].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
