import "server-only";
import { fetchJson } from "@/lib/server/http";
import { expectRows, newest, row, rows } from "./rows";
import type { Reader, Reading } from "./types";

interface Board {
  updated?: string;
  rows: { name: string; score: number; lower?: number; upper?: number; cost?: number; median?: number }[];
}

export function readBoard(board: Board): Reading {
  const results = rows(board.rows.map((r) => row(r.name, { value: r.score, low: r.lower, high: r.upper, cost: r.cost, seconds: r.median, effort: "high" })));
  return { results: { "browser-use": expectRows(results, "Browser Use") }, updated: newest([board.updated]) };
}

export const browserUse: Reader[] = [{ source: "browser-use", key: "python", gives: ["browser-use"], load: async () => readBoard(await fetchJson<Board>("https://browser-use.com/benchmarks/python-agents.json", {}, 15_000)) }];
