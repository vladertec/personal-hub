import "server-only";
import { fetchText } from "@/lib/server/http";
import { expectRows, flight, jsonAfter, newest, row, rows } from "./rows";
import type { Reader, Reading } from "./types";

interface Line {
  metadata: { date?: string; is_router?: boolean; model_org?: { label?: string }; agent_display?: { label?: string }; model_display?: { label?: string }; reasoning_effort?: string | null };
  metrics: { accuracy?: number; accuracy_ci95_half_width?: number; n_trials?: number; total_cost_usd?: number; avg_trial_duration_sec?: number };
}

export function readLeaderboard(html: string): Reading {
  const lines = jsonAfter<Line[]>(flight(html), '"rows":').filter((l) => !l.metadata.is_router);
  const results = rows(
    lines.map(({ metadata: m, metrics }) => {
      const value = metrics.accuracy;
      if (value == null || !m.model_display?.label) return null;
      const half = metrics.accuracy_ci95_half_width ?? NaN;
      return row(m.model_display.label, {
        value,
        low: value - half,
        high: value + half,
        effort: m.reasoning_effort,
        harness: m.agent_display?.label,
        cost: metrics.total_cost_usd && metrics.n_trials ? metrics.total_cost_usd / metrics.n_trials : undefined,
        seconds: metrics.avg_trial_duration_sec,
        date: m.date,
      });
    }),
  );
  return { results: { "terminal-bench": expectRows(results, "Terminal-Bench") }, updated: newest(results.map((r) => r.date)) };
}

export const terminalBench: Reader[] = [{ source: "tbench", key: "leaderboard", gives: ["terminal-bench"], load: async () => readLeaderboard(await fetchText("https://www.tbench.ai/leaderboard", {}, 20_000)) }];
