import "server-only";
import * as XLSX from "xlsx";

/** Values only. Formulas and the printed form of every cell take as long to work out as all the rest, and nobody reads them here. */
const PLAIN = { dense: true, cellFormula: false, cellHTML: false, cellText: false };

/** Every sheet of a workbook, or only the named one, which saves the time of the others. */
export const openBook = (file: ArrayBuffer, sheet?: string | number): XLSX.WorkBook => XLSX.read(Buffer.from(file), { ...PLAIN, sheets: sheet });

/** Rows of one sheet, found by its name or its place. */
export function sheetRows<T>(file: ArrayBuffer, sheet: string | number = 0, options?: XLSX.Sheet2JSONOpts): T[] {
  const book = openBook(file, sheet);
  const cells = book.Sheets[typeof sheet === "number" ? book.SheetNames[sheet] : sheet];
  if (!cells) throw new Error(`The sheet ${sheet} is missing: the file layout changed`);
  return XLSX.utils.sheet_to_json<T>(cells, options);
}

/** Excel counts days from the end of 1899. */
export const serialToIso = (serial: number) => new Date(Math.round((serial - 25569) * 86_400_000)).toISOString().slice(0, 10);
