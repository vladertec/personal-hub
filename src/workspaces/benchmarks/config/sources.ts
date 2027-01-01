/** Who measured. The adapters that read them are in services/sources/, one file each. */
export const SOURCES = [
  { id: "epoch", name: "Epoch AI", url: "https://epoch.ai/benchmarks", licence: "CC BY 4.0" },
  { id: "tbench", name: "Terminal-Bench", url: "https://www.tbench.ai/leaderboard" },
  { id: "scale", name: "Scale Labs", url: "https://labs.scale.com/leaderboard" },
  { id: "vals", name: "Vals AI", url: "https://www.vals.ai/benchmarks" },
  { id: "arena", name: "Arena (LMArena)", url: "https://arena.ai/leaderboard", licence: "CC BY 4.0" },
  { id: "tau", name: "Sierra, τ-bench", url: "https://taubench.com", licence: "MIT" },
  { id: "browser-use", name: "Browser Use", url: "https://browser-use.com/benchmarks/agents" },
  { id: "cognition", name: "Cognition", url: "https://cognition.com/frontiercode" },
  { id: "andon", name: "Andon Labs", url: "https://andonlabs.com/evals/vending-bench-3" },
  { id: "models-dev", name: "models.dev", url: "https://models.dev", licence: "MIT" },
  { id: "openrouter", name: "OpenRouter", url: "https://openrouter.ai/models" },
  { id: "aa", name: "Artificial Analysis", url: "https://artificialanalysis.ai" },
] as const satisfies readonly { id: string; name: string; url: string; licence?: string }[];

export type SourceId = (typeof SOURCES)[number]["id"];
export const source = (id: SourceId) => SOURCES.find((s) => s.id === id)!;
