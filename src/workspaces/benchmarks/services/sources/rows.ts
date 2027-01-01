import { effortOf, harnessName, identify } from "../../domain/names";
import type { Result } from "../../domain/types";

type Raw = Omit<Result, "model" | "effort" | "harness" | "value"> & { value: number | null | undefined; effort?: string | null; harness?: string | null };

const round = (n: number) => Number(n.toFixed(n < 10 ? 3 : 2));

/** A result in the hub's own form, or null for another company's model or an empty cell. */
export function row(name: string, { value, effort, harness, low, high, cost, seconds, date }: Raw): Result | null {
  const who = identify(name);
  if (!who || value == null || !Number.isFinite(value)) return null;
  const level = effortOf(effort) ?? who.effort;
  const program = harnessName(harness) ?? who.harness;
  const number = (n: number | undefined) => (n != null && Number.isFinite(n) ? round(n) : undefined);
  const result: Result = { model: who.id, value: round(value) };
  const rest = { low: number(low), high: number(high), effort: level, harness: program, cost: number(cost), seconds: number(seconds), date };
  for (const [key, item] of Object.entries(rest)) if (item != null) Object.assign(result, { [key]: item });
  return result;
}

export const rows = (list: (Result | null)[]): Result[] => list.filter((r): r is Result => r != null);

/** A page without a single known model has changed its form. That is a failure, not an empty table. */
export function expectRows(results: Result[], what: string): Result[] {
  if (!results.length) throw new Error(`${what}: no results of the three companies found`);
  return results;
}

export const newest = (dates: (string | null | undefined)[]): string | null => dates.filter((d): d is string => !!d).sort().at(-1)?.slice(0, 10) ?? null;

/** Text that a Next.js page sends along for its own components. */
export function flight(html: string): string {
  let text = "";
  for (const match of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) text += JSON.parse(match[1]) as string;
  return text;
}

/** The JSON value that starts right after `marker`. */
export function jsonAfter<T>(text: string, marker: string, from = 0): T {
  const at = text.indexOf(marker, from);
  if (at < 0) throw new Error(`${marker} not found`);
  const start = at + marker.length;
  let depth = 0;
  let quoted = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === "\\") i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") {
      if (--depth === 0) return JSON.parse(text.slice(start, i + 1)) as T;
    }
  }
  throw new Error(`${marker} is cut off`);
}
