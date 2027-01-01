import "server-only";
import { fetchText } from "@/lib/server/http";
import { expectRows, flight, jsonAfter, newest, row, rows } from "./rows";
import type { Reader, Reading } from "./types";

interface Entry {
  model: string;
  score: number;
  confidenceInterval_upper?: number;
  createdAt?: string;
  deprecated?: boolean;
}

export function readPage(id: string, html: string, variant?: string): Reading {
  const text = flight(html);
  const entries = variant ? (jsonAfter<{ key: string; entries: Entry[] }[]>(text, '"variants":').find((v) => v.key === variant)?.entries ?? []) : jsonAfter<Entry[]>(text, '"entries":');
  const results = rows(
    entries
      .filter((e) => !e.deprecated)
      .map((e) => {
        // The page names the half-width of the interval "upper".
        const half = e.confidenceInterval_upper || NaN;
        return row(e.model.replace("(mcp-atlas)", ""), { value: e.score, low: e.score - half, high: e.score + half, date: e.createdAt?.slice(0, 10) });
      }),
  );
  return { results: { [id]: expectRows(results, `Scale ${id}`) }, updated: newest(results.map((r) => r.date)) };
}

const PAGES: { id: string; slug: string; variant?: string }[] = [
  { id: "swe-pro", slug: "swe_bench_pro_v2", variant: "hard" },
  { id: "mcp-atlas", slug: "mcp_atlas" },
  { id: "codebase-qna", slug: "sweatlas-qna" },
  { id: "refactoring", slug: "sweatlas-refactoring" },
  { id: "test-writing", slug: "sweatlas-tw" },
  { id: "hle", slug: "humanitys_last_exam" },
];

export const scale: Reader[] = PAGES.map(({ id, slug, variant }) => ({
  source: "scale",
  key: id,
  gives: [id],
  load: async () => readPage(id, await fetchText(`https://labs.scale.com/leaderboard/${slug}`, {}, 20_000), variant),
}));
