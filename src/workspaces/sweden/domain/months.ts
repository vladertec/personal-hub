/** Months are written YYYY-MM. */
export function addMonths(month: string, by: number): string {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** The newest month that is over. */
export const lastFullMonth = (now = new Date()) => addMonths(now.toISOString().slice(0, 7), -1);

/** Every month from the first to the last, both included. */
export function monthsBetween(first: string, last: string): string[] {
  const out: string[] = [];
  for (let m = first; m <= last; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** Change against a year earlier in percent. Too few ads would make it a coincidence. */
export function yearChange(recent: number, before: number, least = 20): number | null {
  return before >= least ? (recent / before - 1) * 100 : null;
}
