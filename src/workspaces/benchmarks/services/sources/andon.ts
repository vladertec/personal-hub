import "server-only";
import { fetchText } from "@/lib/server/http";
import { expectRows, newest, row, rows } from "./rows";
import type { Reader, Reading } from "./types";

const plain = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const money = (text: string) => Number(text.replace(/[$,\s]/g, ""));

/** The page is a plain table: rank, model with effort, value ± error, cost of a run. */
export function readVending(html: string): Reading {
  const lines = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(([, body]) => [...body.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, cell]) => plain(cell)));
  const results = rows(
    lines.map((cells) => {
      const at = cells.findIndex((c) => /^\$[\d,.]+\s*±/.test(c));
      const name = cells[at - 1]?.match(/^(.*?)\s+(none|low|medium|high|xhigh|max)?$/);
      if (at < 1) return null;
      const [value, error] = cells[at].split("±").map(money);
      return row(name?.[1] ?? cells[at - 1], { value, low: value - 1.96 * error, high: value + 1.96 * error, effort: name?.[2], cost: cells[at + 1] ? money(cells[at + 1]) : undefined });
    }),
  );
  const changed = plain(html).match(/Changelog:?\s*([A-Z][a-z]{2} \d{1,2}, \d{4})/)?.[1];
  return { results: { vending: expectRows(results, "Vending-Bench 3") }, updated: changed ? newest([new Date(`${changed} UTC`).toISOString()]) : null };
}

export const andon: Reader[] = [{ source: "andon", key: "vending", gives: ["vending"], load: async () => readVending(await fetchText("https://andonlabs.com/evals/vending-bench-3", {}, 20_000)) }];
