import { describe, expect, it } from "vitest";
import { effortOf, harnessName, identify } from "@/workspaces/benchmarks/domain/names";

describe("names of the sources", () => {
  it.each([
    ["claude-opus-5-6_max", "claude-opus-5.6", "max", undefined],
    ["Claude Opus 5.6 (Max)", "claude-opus-5.6", "max", undefined],
    ["Opus 5.6 (Claude Code) xHigh*", "claude-opus-5.6", "xhigh", "Claude Code"],
    ["anthropic/claude-opus-5-6", "claude-opus-5.6", undefined, undefined],
    ["GPT-6.3 Astra (high)", "gpt-6.3-astra", "high", undefined],
    ["openai/gpt-6.2-sol", "gpt-6.2-sol", undefined, undefined],
    ["Gemini 4 Neon", "gemini-4-neon", undefined, undefined],
  ])("reads %s", (raw, id, effort, harness) => {
    const who = identify(raw)!;
    expect(who.id).toBe(id);
    expect(who.effort).toBe(effort);
    expect(who.harness).toBe(harness);
  });

  it("leaves other products and other companies out", () => {
    for (const raw of ["gpt-6.2-cyber", "gemini-embedding-2", "gpt-oss-120b", "llama-4", "grok-5", "claude-opus-5-6_promax"]) expect(identify(raw)).toBeNull();
  });

  it("gives every program and effort one spelling", () => {
    expect(harnessName("claude_code")).toBe("Claude Code");
    expect(harnessName("Codex CLI")).toBe("Codex");
    expect(harnessName(" ")).toBeUndefined();
    expect(effortOf("Extra High")).toBe("xhigh");
    expect(effortOf("unknown")).toBeUndefined();
  });
});
