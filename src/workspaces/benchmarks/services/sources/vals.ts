import "server-only";
import { fetchText } from "@/lib/server/http";
import { identify } from "../../domain/names";
import type { Result } from "../../domain/types";
import { expectRows, newest, row, rows } from "./rows";
import type { Fact, Reader, Reading } from "./types";

/** Astro packs every value of a component as [0, value] and every list as [1, list]. */
function unpack(value: unknown): unknown {
  if (!Array.isArray(value) || value.length !== 2) return value;
  const [kind, body] = value as [number, unknown];
  if (kind === 1 && Array.isArray(body)) return body.map(unpack);
  if (body && typeof body === "object" && !Array.isArray(body)) return Object.fromEntries(Object.entries(body).map(([k, v]) => [k, unpack(v)]));
  return body;
}

const decode = (text: string) => text.replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Data of every component of the page that has the named property, the largest first. */
export function componentData<T>(html: string, property: string): T[] {
  const found: { size: number; data: T }[] = [];
  for (const [, raw] of html.matchAll(/<astro-island[^>]*\sprops="([^"]*)"/g)) {
    if (!raw.includes(`&quot;${property}&quot;`)) continue;
    const props = JSON.parse(decode(raw)) as Record<string, unknown>;
    if (property in props) found.push({ size: raw.length, data: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, unpack(v)])) as T });
  }
  if (!found.length) throw new Error(`Vals: ${property} is missing on the page`);
  return found.sort((a, b) => b.size - a.size).map((f) => f.data);
}

interface Line {
  accuracy?: number;
  stderr?: number;
  latency?: number;
  cost_per_test?: number;
  harness?: string;
  reasoning_effort?: string | null;
  token_totals?: { output_tokens?: number };
  turn_metrics?: { tasks_measured?: number; avg_turns?: number; avg_query_seconds?: number; avg_ttft_seconds?: number };
}

interface View {
  metadata?: { updated?: string };
  tasks: Record<string, Record<string, Line>>;
}

const view = (html: string) => componentData<{ benchmarkView: View }>(html, "benchmarkView")[0].benchmarkView;

const read = (lines: Record<string, Line> | undefined): Result[] =>
  rows(
    Object.entries(lines ?? {}).map(([name, l]) => {
      const spread = 1.96 * (l.stderr || NaN);
      return row(name, { value: l.accuracy, low: Math.max(0, (l.accuracy ?? 0) - spread), high: Math.min(100, (l.accuracy ?? 0) + spread), cost: l.cost_per_test, seconds: l.latency, harness: l.harness, effort: l.reasoning_effort });
    }),
  );

export function readBenchmark(id: string, html: string): Reading {
  const data = view(html);
  return { results: { [id]: expectRows(read(data.tasks.overall), `Vals ${id}`) }, updated: newest([data.metadata?.updated]) };
}

/**
 * Speed while a model builds an application: everything it wrote, thinking included,
 * divided by the time of its answers. A chat answer of a few words is faster.
 */
export function readSpeed(html: string): Fact[] {
  const facts: Fact[] = [];
  for (const [name, { token_totals: tokens, turn_metrics: turns }] of Object.entries(view(html).tasks.overall ?? {})) {
    const who = identify(name);
    if (!who || !tokens?.output_tokens || !turns?.tasks_measured || !turns.avg_turns || !turns.avg_query_seconds) continue;
    const perSecond = tokens.output_tokens / (turns.tasks_measured * turns.avg_turns) / turns.avg_query_seconds;
    facts.push({ id: who.id, speed: { tokens: Math.round(perSecond), first: turns.avg_ttft_seconds ? Number(turns.avg_ttft_seconds.toFixed(1)) : null } });
  }
  return facts;
}

interface EffortLine {
  model: string;
  effort?: string;
  score?: number;
  se?: number;
  cost_per_test?: number;
  latency_s?: { mean?: number };
}

/** The index with every effort level and its price. The table adds the models that the chart leaves out. */
export function readIndex(html: string): Reading {
  const { results, updated } = readBenchmark("vals-index", html);
  const table = results!["vals-index"];
  try {
    const { records } = componentData<{ records: EffortLine[] }>(html, "records")[0];
    const levels = rows(records.map((r) => row(r.model, { value: r.score, effort: r.effort, low: (r.score ?? 0) - 1.96 * (r.se || NaN), high: (r.score ?? 0) + 1.96 * (r.se || NaN), cost: r.cost_per_test, seconds: r.latency_s?.mean })));
    const charted = new Set(levels.map((l) => l.model));
    return { results: { "vals-index": [...levels, ...table.filter((l) => !charted.has(l.model))] }, updated };
  } catch {
    return { results: { "vals-index": table }, updated };
  }
}

export function readHarness(html: string): Reading {
  interface Point { model: string; harness: string; score: number; se?: number; cost?: number; latency?: number }
  const { points, date } = componentData<{ points: Point[]; date?: string }>(html, "points")[0];
  const results = rows(points.map((p) => row(p.model, { value: p.score, low: p.score - 1.96 * (p.se || NaN), high: p.score + 1.96 * (p.se || NaN), harness: p.harness, cost: p.cost, seconds: p.latency })));
  return { results: { harness: expectRows(results, "Vals harness") }, updated: newest([date]) };
}

/** The same tasks without and with written instructions. */
export function readSkills(html: string): Reading {
  const data = view(html);
  return {
    results: { skills: expectRows(read(data.tasks.with_skills), "Vals skills"), "skills-without": read(data.tasks.no_skills) },
    updated: newest([data.metadata?.updated]),
  };
}

const page = (slug: string) => fetchText(`https://www.vals.ai/benchmarks/${slug}`, {}, 20_000);
const plain = (id: string, slug: string): Reader => ({ source: "vals", key: id, gives: [id], load: async () => readBenchmark(id, await page(slug)) });

export const vals: Reader[] = [
  { source: "vals", key: "vals-index", gives: ["vals-index"], load: async () => readIndex(await page("vals_index")) },
  {
    source: "vals",
    key: "vibe-code",
    gives: ["vibe-code"],
    async load() {
      const html = await page("vibe-code-v1-1-1");
      return { ...readBenchmark("vibe-code", html), facts: readSpeed(html) };
    },
  },
  plain("cua-work", "cua_work"),
  plain("code-migration", "code-migration-v1-1"),
  { source: "vals", key: "skills", gives: ["skills"], load: async () => readSkills(await page("skillsbench")) },
  { source: "vals", key: "harness", gives: ["harness"], load: async () => readHarness(await page("harness-benchmark")) },
];
