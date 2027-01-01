import "server-only";
import { fetchJson } from "@/lib/server/http";
import { expectRows, newest, row, rows } from "./rows";
import type { Reader, Reading } from "./types";

const BASE = "https://raw.githubusercontent.com/sierra-research/tau2-bench/main/web/leaderboard/public/submissions";

interface Submission {
  model_name: string;
  submission_date?: string;
  submission_type?: string;
  reasoning_effort?: string | null;
  results?: { banking_knowledge?: { pass_1?: number | null } | null };
}

export function readSubmissions(list: Submission[]): Reading {
  const results = rows(
    list
      .filter((s) => s.submission_type !== "custom")
      .map((s) => row(s.model_name, { value: s.results?.banking_knowledge?.pass_1, effort: s.reasoning_effort, date: s.submission_date })),
  );
  return { results: { "tau-banking": expectRows(results, "τ-bench") }, updated: newest(results.map((r) => r.date)) };
}

export const tau: Reader[] = [
  {
    source: "tau",
    key: "banking",
    gives: ["tau-banking"],
    async load() {
      const { submissions } = await fetchJson<{ submissions: string[] }>(`${BASE}/manifest.json`, {}, 15_000);
      // Only runs of the authors themselves, so the conditions are the same for every model.
      const own = submissions.filter((id) => /_sierra_/.test(id) && /^(gpt|claude|gemini)/.test(id));
      const read = await Promise.allSettled(own.map((id) => fetchJson<Submission>(`${BASE}/${encodeURIComponent(id)}/submission.json`, {}, 15_000)));
      return readSubmissions(read.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])));
    },
  },
];
