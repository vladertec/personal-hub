import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { unzipFiles, unzipFirst } from "@/lib/server/zip";
import { readFrontierCode } from "@/workspaces/benchmarks/services/sources/cognition";
import { expectRows, flight, jsonAfter, newest, row } from "@/workspaces/benchmarks/services/sources/rows";
import { readPage } from "@/workspaces/benchmarks/services/sources/scale";
import { readSubmissions } from "@/workspaces/benchmarks/services/sources/tau";
import { readLeaderboard } from "@/workspaces/benchmarks/services/sources/terminal-bench";
import { readBenchmark } from "@/workspaces/benchmarks/services/sources/vals";

/** A page that sends its data the way Next.js does, cut in the middle of a word. */
function page(text: string): string {
  const cut = Math.floor(text.length / 2);
  return [text.slice(0, cut), text.slice(cut)].map((s) => `<script>self.__next_f.push([1,${JSON.stringify(s)}])</script>`).join("");
}
const island = (props: object) => `<astro-island uid="1" props="${JSON.stringify(props).replace(/"/g, "&quot;")}"></astro-island>`;

describe("reading helpers", () => {
  it("puts the text of a page together and takes the value after a marker", () => {
    const text = flight(page('x"rows":[{"a":"} ] \\" "},{"a":[1,2]}],"rest":1'));
    expect(jsonAfter(text, '"rows":')).toEqual([{ a: '} ] " ' }, { a: [1, 2] }]);
    expect(() => jsonAfter(text, '"none":')).toThrow("not found");
    expect(() => jsonAfter('"rows":[1,2', '"rows":')).toThrow("cut off");
  });
  it("keeps only models of the three companies and never invents a number", () => {
    expect(row("Grok 5", { value: 50 })).toBeNull();
    expect(row("Claude Opus 5.6", { value: null })).toBeNull();
    expect(row("Claude Opus 5.6", { value: 50.1234, low: NaN, cost: undefined })).toEqual({ model: "claude-opus-5.6", value: 50.12 });
    expect(() => expectRows([], "Test")).toThrow("Test");
    expect(newest(["2026-01-02", null, "2026-03-01T10:00:00Z"])).toBe("2026-03-01");
  });
  it("reads files of an archive by name", () => {
    const file = (name: string, text: string, packed: boolean) => {
      const body = packed ? deflateRawSync(Buffer.from(text)) : Buffer.from(text);
      return { name, body, method: packed ? 8 : 0 };
    };
    const files = [file("a.csv", "one", true), file("b.csv", "two", false)];
    const locals: Buffer[] = [];
    const central: Buffer[] = [];
    let at = 0;
    for (const f of files) {
      const local = Buffer.alloc(30 + f.name.length);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(f.name.length, 26);
      local.write(f.name, 30);
      const entry = Buffer.alloc(46 + f.name.length);
      entry.writeUInt32LE(0x02014b50, 0);
      entry.writeUInt16LE(f.method, 10);
      entry.writeUInt32LE(f.body.length, 20);
      entry.writeUInt16LE(f.name.length, 28);
      entry.writeUInt32LE(at, 42);
      entry.write(f.name, 46);
      locals.push(local, f.body);
      central.push(entry);
      at += local.length + f.body.length;
    }
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(at, 16);
    const zip = Buffer.concat([...locals, ...central, end]);
    expect(unzipFirst(zip).toString()).toBe("one");
    const some = unzipFiles(zip, ["b.csv", "c.csv"]);
    expect([...some.keys()]).toEqual(["b.csv"]);
    expect(some.get("b.csv")!.toString()).toBe("two");
  });
});

describe("readers", () => {
  it("Terminal-Bench: error, cost of one run, effort and program", () => {
    const line = (label: string, extra: object = {}) => ({ metadata: { date: "2026-12-01", agent_display: { label: "Claude Code" }, model_display: { label }, reasoning_effort: "max", ...extra }, metrics: { accuracy: 70, accuracy_ci95_half_width: 3, n_trials: 10, total_cost_usd: 25 } });
    const { results, updated } = readLeaderboard(page(`"rows":${JSON.stringify([line("Claude Opus 5.6"), line("Claude Opus 5.6", { is_router: true }), line("Qwen 4")])}`));
    expect(results!["terminal-bench"]).toEqual([{ model: "claude-opus-5.6", value: 70, low: 67, high: 73, effort: "max", harness: "Claude Code", cost: 2.5, date: "2026-12-01" }]);
    expect(updated).toBe("2026-12-01");
  });
  it("Scale: leaves withdrawn entries out", () => {
    const entries = [{ model: "GPT-6 Astra (high)", score: 40, confidenceInterval_upper: 2 }, { model: "Claude Opus 5.6", score: 90, deprecated: true }];
    expect(readPage("hle", page(`"entries":${JSON.stringify(entries)}`)).results!.hle).toEqual([{ model: "gpt-6-astra", value: 40, low: 38, high: 42, effort: "high" }]);
  });
  it("FrontierCode: a share becomes percent", () => {
    const text = `"harness":${JSON.stringify({ "claude-opus-5-6": "Claude Code" })},"data":${JSON.stringify({ "claude-opus-5-6": { max: { main: { new_score: 0.576, cost: 3 } }, low: {} } })}`;
    expect(readFrontierCode(page(text)).results!.frontiercode).toEqual([{ model: "claude-opus-5.6", value: 57.6, effort: "max", harness: "Claude Code", cost: 3 }]);
  });
  it("Vals: unpacks the data of a component", () => {
    const html = island({ benchmarkView: [0, { metadata: [0, { updated: [0, "2026-12-31"] }], tasks: [0, { overall: [0, { "openai/gpt-6.2-sol": [0, { accuracy: [0, 60], stderr: [0, 1], cost_per_test: [0, 0.5] }] }] }] }] });
    expect(readBenchmark("cua-work", html)).toEqual({ results: { "cua-work": [{ model: "gpt-6.2-sol", value: 60, low: 58.04, high: 61.96, cost: 0.5 }] }, updated: "2026-12-31" });
  });
  it("τ-bench: leaves changed harnesses out", () => {
    const one = { model_name: "gpt-6-astra", results: { banking_knowledge: { pass_1: 50 } } };
    expect(readSubmissions([one, { ...one, submission_type: "custom" }]).results!["tau-banking"]).toHaveLength(1);
  });
});
