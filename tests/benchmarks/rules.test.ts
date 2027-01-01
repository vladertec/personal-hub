import { describe, expect, it } from "vitest";
import { benchmark } from "@/workspaces/benchmarks/config/benchmarks";
import { SCENARIOS } from "@/workspaces/benchmarks/config/scenarios";
import { blended, predecessor } from "@/workspaces/benchmarks/domain/catalog";
import { monthly } from "@/workspaces/benchmarks/domain/cost";
import { mixed, PLAIN } from "@/workspaces/benchmarks/domain/mix";
import { areaScores, flagships, verdict } from "@/workspaces/benchmarks/domain/overview";
import { byRelease, cheapestAt, frontier, periods, reigns } from "@/workspaces/benchmarks/domain/progress";
import { atCeiling, bestOf, combine, level, share, standings, taskCost, thrifty } from "@/workspaces/benchmarks/domain/rank";
import { advise, available } from "@/workspaces/benchmarks/domain/recommend";
import { board, INDEX, models } from "./fixtures";

const pct = { unit: "pct" } as const;

describe("catalog", () => {
  const list = models();
  const get = (id: string) => list.find((m) => m.id === id)!;

  it("marks the newest model of every line in the newest generation as current", () => {
    expect(list.filter((m) => m.current).map((m) => m.id).sort()).toEqual(["claude-haiku-5.5", "claude-opus-5.5", "gemini-4-neon", "gpt-6", "gpt-ada"]);
  });
  it("never recommends a model with limited access", () => {
    expect(available(get("gpt-ada"))).toBe(false);
    expect(flagships(list).map((m) => m.id).sort()).toEqual(["claude-opus-5.5", "gemini-4-neon", "gpt-6"]);
  });
  it("finds the model that was replaced and joins two prices into one", () => {
    expect(predecessor(get("claude-opus-5.5"), list)?.id).toBe("claude-opus-5");
    expect(blended({ input: 4, output: 20 })).toBe(8);
  });
  it("calls a lead within the error a tie and names stronger closed models", () => {
    const v = verdict(list)!;
    expect([v.best.id, v.rival?.id, v.gap, v.tied]).toEqual(["claude-opus-5.5", "gpt-6", 2, true]);
    expect(v.closed.map((m) => m.id)).toEqual(["gpt-ada"]);
  });
});

describe("ranking", () => {
  it("takes the best run of a model, and the cheaper one at the same result", () => {
    const best = bestOf([{ model: "a", value: 70, cost: 3 }, { model: "a", value: 70, cost: 1 }, { model: "a", value: 60, cost: 0.1 }]);
    expect(best.get("a")).toEqual({ model: "a", value: 70, cost: 1 });
  });
  it("finds the cheapest run that keeps nearly the whole result", () => {
    expect(thrifty([{ model: "a", value: 60, cost: 10 }, { model: "a", value: 59, cost: 4 }, { model: "a", value: 40, cost: 1 }])?.cost).toBe(4);
    expect(thrifty([{ model: "a", value: 60 }])).toBeNull();
  });
  it("tells a tie by the published errors, or else by two hundredths", () => {
    const list = standings(board({ "terminal-bench": [{ model: "gpt-6", value: 70, low: 67, high: 73 }, { model: "claude-opus-5.5", value: 68, low: 65, high: 71 }, { model: "gemini-4-neon", value: 50, low: 47, high: 53 }] }), "terminal-bench");
    expect(list.map((r) => r.tied)).toEqual([undefined, true, false]);
    const plain = standings(board({ "terminal-bench": [{ model: "gpt-6", value: 100 }, { model: "claude-opus-5.5", value: 98.5 }, { model: "gemini-4-neon", value: 97 }] }), "terminal-bench");
    expect(plain.map((r) => level(plain[0], r))).toEqual([true, true, false]);
  });
  it("puts different scales side by side", () => {
    expect(share(pct, 35, 70)).toBe(50);
    expect(share({ unit: "elo" }, 1500, 1500)).toBe(100);
    expect(share({ unit: "elo" }, 1100, 1500)).toBeCloseTo(18.18, 2);
    expect(share({ unit: "usd" }, 5, 10)).toBeNull();
  });
  it("drops a test that no longer tells the best apart", () => {
    expect(atCeiling(pct, [{ value: 99 }, { value: 97 }, { value: 96 }])).toBe(true);
    expect(atCeiling(pct, [{ value: 99 }, { value: 97 }, { value: 80 }])).toBe(false);
  });
  it("does not reward a model for skipping the hard test", () => {
    const b = board({
      "terminal-bench": [{ model: "gpt-6", value: 90 }, { model: "claude-opus-5.5", value: 85 }, { model: "gemini-4-neon", value: 80 }],
      frontiercode: [{ model: "gpt-6", value: 30 }, { model: "claude-opus-5.5", value: 20 }],
    });
    const scores = combine(b, ["terminal-bench", "frontiercode"].map((id) => ({ benchmark: benchmark(id)!, weight: 1 })), available);
    expect(scores[0]).toMatchObject({ value: 100, coverage: 1 });
    expect(scores[0].model.id).toBe("gpt-6");
    expect(scores.find((s) => s.model.id === "gemini-4-neon")!.coverage).toBe(0.5);
  });
  it("measures the cost of a task against the cheapest model", () => {
    const b = board({ "terminal-bench": [{ model: "gpt-6", value: 90, cost: 6 }, { model: "claude-haiku-5.5", value: 60, cost: 0.5 }, { model: "claude-opus-5.5", value: 85, cost: 3 }] });
    const costs = taskCost(b, ["terminal-bench"], available);
    expect(costs.get("claude-haiku-5.5")).toBeCloseTo(1);
    expect(costs.get("gpt-6")).toBeCloseTo(12);
  });
});

describe("progress", () => {
  it("joins records into periods of one company", () => {
    const list = periods(reigns(INDEX.filter((p) => !p.limited)));
    expect(list.map((p) => [p.company, p.from, p.to])).toEqual([["anthropic", "2026-01-10", "2026-04-01"], ["google", "2026-04-01", "2026-05-01"], ["openai", "2026-05-01", "2026-06-10"], ["anthropic", "2026-06-10", null]]);
  });
  it("places a result on the release day of the model", () => {
    const [point] = byRelease(board({ frontiercode: [{ model: "gpt-6", value: 40, date: "2026-12-01" }] }), "frontiercode");
    expect(point).toMatchObject({ date: "2026-05-01", value: 40 });
  });
  it("follows the lowest price of a level", () => {
    expect(cheapestAt(models(), 150).map((p) => [p.model.id, p.price])).toEqual([["claude-opus-5", 10], ["gemini-4-neon", 6]]);
  });
  it("keeps only what nobody beats in both result and price", () => {
    expect(frontier([[1, 5], [2, 4], [3, 9]], ([c]) => c, ([, v]) => v)).toEqual([[1, 5], [3, 9]]);
  });
});

describe("advice", () => {
  const b = board({
    "vibe-code": [{ model: "claude-opus-5.5", value: 80, cost: 4 }, { model: "gpt-6", value: 70, cost: 8 }, { model: "claude-haiku-5.5", value: 30, cost: 0.2 }],
    "terminal-bench": [{ model: "claude-opus-5.5", value: 70, cost: 4 }, { model: "gpt-6", value: 71, cost: 8 }, { model: "claude-haiku-5.5", value: 30, cost: 0.2 }],
    frontiercode: [
      { model: "claude-opus-5.5", value: 57, cost: 4, effort: "max" },
      { model: "claude-opus-5.5", value: 56, cost: 2, effort: "high" },
      { model: "claude-opus-5.5", value: 40, cost: 1, effort: "low" },
      { model: "gpt-6", value: 40, cost: 8 },
      { model: "gpt-ada", value: 90, cost: 20 },
    ],
  });
  it("recommends the strongest open model with its evidence and an effort tip", () => {
    const advice = advise(b, SCENARIOS.find((s) => s.id === "scratch")!)!;
    expect(advice.best.model.id).toBe("claude-opus-5.5");
    expect(advice.other?.model.id).toBe("gpt-6");
    expect(advice.best.evidence.map((e) => e.benchmark)).toEqual(expect.arrayContaining(["vibe-code", "terminal-bench", "frontiercode"]));
    expect(advice.best.tip).toMatchObject({ benchmark: "frontiercode", effort: "high", saving: 2 });
  });
  it("says nothing without results", () => {
    expect(advise(board({}), SCENARIOS[0])).toBeNull();
  });
  it("ranks by the reader's own weights", () => {
    const scores = areaScores(b);
    const none = { ...PLAIN, software: 0, agents: 0, computer: 0, reasoning: 0, knowledge: 0, multimodal: 0, cheap: 0, fast: 0 };
    expect(mixed(b, scores, none)).toEqual([]);
    expect(mixed(b, scores, { ...none, cheap: 3 })[0].model.id).toBe("claude-haiku-5.5");
    expect(mixed(b, scores, { ...none, software: 3 })[0].model.id).toBe("claude-opus-5.5");
  });
});

describe("money", () => {
  it("counts a month with and without the cache", () => {
    const price = { input: 4, output: 20, cached: 0.4 };
    expect(monthly(price, { requests: 100, input: 10_000, output: 1_000, cached: 0 })).toBeCloseTo(180);
    expect(monthly(price, { requests: 100, input: 10_000, output: 1_000, cached: 1 })).toBeCloseTo(72);
    expect(monthly({ ...price, cached: null }, { requests: 100, input: 10_000, output: 1_000, cached: 1 })).toBeCloseTo(180);
  });
  it("charges a long request at the long price", () => {
    expect(monthly({ input: 1, output: 1, cached: null, longFrom: 1000, longInput: 2, longOutput: 3 }, { requests: 1, input: 2000, output: 1000, cached: 0 })).toBeCloseTo(0.21);
  });
});
