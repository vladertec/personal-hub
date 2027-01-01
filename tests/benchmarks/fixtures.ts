import type { Board, Model, Result } from "@/workspaces/benchmarks/domain/types";
import { buildModels, type Fact } from "@/workspaces/benchmarks/domain/catalog";

/** Invented figures: they test the arithmetic, not the state of the market. */
const FACTS: Fact[] = [
  { id: "claude-opus-5", name: "Claude Opus 5", released: "2026-01-10", price: { input: 5, output: 25, cached: 0.5 } },
  { id: "claude-opus-5.5", name: "Claude Opus 5.5", released: "2026-06-10", price: { input: 4, output: 20, cached: 0.4 }, context: 1_000_000 },
  { id: "claude-haiku-5.5", name: "Claude Haiku 5.5", released: "2026-07-01", price: { input: 0.2, output: 1, cached: null } },
  { id: "gpt-6", name: "GPT-6", released: "2026-05-01", price: { input: 8, output: 40, cached: 0.8 }, context: 1_050_000 },
  { id: "gpt-ada", name: "GPT-Ada", released: "2026-08-01", limited: true, price: { input: 20, output: 100, cached: null } },
  { id: "gemini-4-neon", name: "Gemini 4 Neon", released: "2026-04-01", price: { input: 3, output: 15, cached: 0.3 } },
];

const VALUES: Record<string, number> = { "claude-opus-5": 150, "claude-opus-5.5": 160, "claude-haiku-5.5": 140, "gpt-6": 158, "gpt-ada": 170, "gemini-4-neon": 152 };

export const INDEX: Board["index"] = FACTS.map((f) => ({ model: f.id, name: f.name!, company: f.id.startsWith("claude") ? "anthropic" : f.id.startsWith("gpt") ? "openai" : "google", date: f.released!, value: VALUES[f.id], low: VALUES[f.id] - 2, high: VALUES[f.id] + 2, limited: !!f.limited }));

export const models = (results: Record<string, Result[]> = {}): Model[] => buildModels(FACTS.map((fact) => ({ source: "models-dev" as const, fact })), INDEX, results);
export const board = (results: Record<string, Result[]>): Pick<Board, "models" | "results" | "index"> => ({ models: models(results), results, index: INDEX });
