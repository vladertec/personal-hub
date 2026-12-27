import type { TaxLine } from "./types";

/** The total rate of a municipality, rounded to a whole number, names the table. Exactly one half goes down. */
export const tableFor = (rate: number) => Math.ceil(Number((rate - 0.5).toFixed(4)));

/** Tax on a monthly salary by the official table. Null above or below the table. */
export function monthlyTax(gross: number, lines: TaxLine[]): number | null {
  const line = lines.find((l) => gross <= l.to);
  if (!line || gross <= 0) return null;
  return line.tax ?? Math.floor((Math.floor(gross) * line.share!) / 100);
}
