import "server-only";
import { fetchText } from "@/lib/server/http";
import { expectRows, flight, jsonAfter, row, rows } from "./rows";
import type { Reader, Reading } from "./types";

type Cell = { new_score?: number; cost?: number };

export function readFrontierCode(html: string): Reading {
  const text = flight(html);
  const from = text.indexOf('"harness":{');
  const programs = jsonAfter<Record<string, string>>(text, '"harness":', Math.max(0, from));
  const data = jsonAfter<Record<string, Record<string, { main?: Cell }>>>(text, '"data":', Math.max(0, from));
  const results = rows(
    Object.entries(data).flatMap(([model, levels]) =>
      Object.entries(levels).map(([effort, { main }]) => row(model, { value: main?.new_score == null ? null : 100 * main.new_score, effort, cost: main?.cost, harness: programs[model] })),
    ),
  );
  return { results: { frontiercode: expectRows(results, "FrontierCode") } };
}

export const cognition: Reader[] = [{ source: "cognition", key: "frontiercode", gives: ["frontiercode"], load: async () => readFrontierCode(await fetchText("https://cognition.com/frontiercode", {}, 20_000)) }];
