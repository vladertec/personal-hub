import "server-only";
import { fetchJson } from "@/lib/server/http";
import { expectRows, newest, row, rows } from "./rows";
import type { Reader, Reading } from "./types";

interface Line {
  model_name: string;
  category: string;
  leaderboard_publish_date?: string;
  rating?: number;
  rating_lower?: number;
  rating_upper?: number;
  score?: number;
  score_ci_lower?: number;
  score_ci_upper?: number;
  cost_per_task_p50?: number | null;
}

export function readBoard(id: string, page: { rows: { row: Line }[] }): Reading {
  const lines = page.rows.map((r) => r.row).filter((l) => l.category === "overall");
  const results = rows(
    lines.map((l) =>
      l.rating != null
        ? row(l.model_name, { value: Math.round(l.rating), low: l.rating_lower, high: l.rating_upper })
        : row(l.model_name, { value: 100 * (l.score ?? NaN), low: 100 * (l.score_ci_lower ?? NaN), high: 100 * (l.score_ci_upper ?? NaN), cost: l.cost_per_task_p50 ?? undefined }),
    ),
  );
  return { results: { [id]: expectRows(results, `Arena ${id}`) }, updated: newest(lines.map((l) => l.leaderboard_publish_date)) };
}

const board = (id: string, config: string): Reader => ({
  source: "arena",
  key: id,
  gives: [id],
  load: async () => readBoard(id, await fetchJson(`https://datasets-server.huggingface.co/rows?dataset=lmarena-ai/leaderboard-dataset&config=${config}&split=latest&offset=0&length=100`, {}, 20_000)),
});

export const arena: Reader[] = [board("arena-agent", "agent"), board("arena-vision", "vision"), board("arena-document", "document")];
