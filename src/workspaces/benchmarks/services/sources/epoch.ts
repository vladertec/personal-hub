import "server-only";
import { fetchBytes, parseCsv } from "@/lib/server/http";
import { unzipFiles } from "@/lib/server/zip";
import { identify } from "../../domain/names";
import type { IndexPoint, Result } from "../../domain/types";
import { newest, row, rows } from "./rows";
import type { Fact, Reader, Reading } from "./types";

type Line = Record<string, string>;

const num = (text: string | undefined) => (text?.trim() ? Number(text) : undefined);

/** How to read one file of the archive. `scale` turns a share of 1 into percent. */
interface Sheet {
  id: string;
  file: string;
  score: string;
  scale?: number;
  read?: (line: Line, score: number) => Partial<Omit<Result, "model" | "value" | "effort">> & { effort?: string };
}

/** Epoch's own runs come with a standard error. The interval is 95%. A perfect score has no error to show. */
const own = (line: Line, score: number) => {
  const error = num(line.stderr);
  return !error ? { date: line["Started at"]?.slice(0, 10) || undefined } : { low: Math.max(0, score - 196 * error), high: Math.min(100, score + 196 * error), date: line["Started at"]?.slice(0, 10) || undefined };
};

const SHEETS: Sheet[] = [
  { id: "cursorbench", file: "cursorbench_external.csv", score: "Score", read: (l) => ({ effort: l["Reasoning level"], cost: num(l["Cost per task"]) }) },
  { id: "frontierswe", file: "frontierswe_external.csv", score: "Score", read: (l) => ({ harness: l.Harness, low: 100 * Number(l["Worst@5"]), high: 100 * Number(l["Best@5"]), cost: num(l["Average cost (USD)"]), seconds: (num(l["Average duration (hours)"]) ?? NaN) * 3600 }) },
  { id: "mirrorcode", file: "mirrorcode.csv", score: "mean_score", read: own },
  { id: "apex-agents", file: "apex_agents_external.csv", score: "Mean score", read: (l, s) => ({ low: s - 1.96 * Number(l["Mean Standard Error"]), high: Math.min(100, s + 1.96 * Number(l["Mean Standard Error"])) }) },
  { id: "remote-labor", file: "rli_external.csv", score: "Score" },
  { id: "post-train", file: "posttrainbench_external.csv", score: "Average (%)", read: (l) => ({ harness: l.Scaffold }) },
  { id: "osworld", file: "osworld_2_external.csv", score: "Binary accuracy", read: (l) => ({ effort: l.Reasoning }) },
  { id: "arc-agi-2", file: "arc_agi_2_external.csv", score: "Score", read: (l) => ({ cost: num(l["Cost per task"]) }) },
  { id: "critpt", file: "critpt_v2_external.csv", score: "Accuracy" },
  { id: "frontiermath", file: "frontiermath_tier_4_v2.csv", score: "mean_score", read: own },
  { id: "simplebench", file: "simplebench_external.csv", score: "Score (AVG@5)" },
  { id: "gpqa", file: "gpqa_diamond.csv", score: "mean_score", read: own },
  { id: "aime", file: "otis_mock_aime_2024_2025.csv", score: "mean_score", read: own },
  { id: "gdp-pdf", file: "gdp_pdf_external.csv", score: "GDP.pdf score" },
  { id: "omniscience", file: "aa_omniscience_external.csv", score: "Score" },
  { id: "simpleqa", file: "simpleqa_verified.csv", score: "mean_score", read: own },
  { id: "furniture", file: "furniture_assembly.csv", score: "mean_score", read: own },
  { id: "blueprint", file: "blueprint_bench_2_external.csv", score: "Score" },
  { id: "metr-horizon", file: "metr_time_horizons_external.csv", score: "Time horizon", scale: 1, read: (l) => ({ low: num(l.CI_low), high: num(l.CI_high) }) },
];

const INDEX = "epoch_capabilities_index/eci_scores.csv";
const MODELS = "model_metadata.csv";

export function readSheet(sheet: Sheet, csv: string): Result[] {
  const scale = sheet.scale ?? 100;
  return rows(
    parseCsv(csv).map((line) => {
      const score = num(line[sheet.score]);
      if (score == null) return null;
      return row(line["Model version"], { value: score * scale, ...sheet.read?.(line, score * scale) });
    }),
  );
}

export function readArchive(files: Map<string, string>): Reading {
  const results: Record<string, Result[]> = {};
  for (const sheet of SHEETS) {
    const csv = files.get(sheet.file);
    if (csv) results[sheet.id] = readSheet(sheet, csv);
  }

  const index: IndexPoint[] = [];
  for (const line of parseCsv(files.get(INDEX) ?? "")) {
    const who = identify(line.Model);
    const value = num(line.eci);
    if (!who || value == null || !line.date) continue;
    index.push({ model: who.id, name: line["Display name"], company: who.company, date: line.date, value, low: num(line.eci_ci_low) ?? value, high: num(line.eci_ci_high) ?? value, limited: line["Model accessibility"] === "Limited access" });
  }
  if (!index.length) throw new Error("Epoch: the capabilities index is missing");

  const facts = new Map<string, Fact>();
  for (const line of parseCsv(files.get(MODELS) ?? "")) {
    const who = identify(line.model_version);
    if (!who || !line.date) continue;
    const known = facts.get(who.id);
    // A later snapshot of a model keeps the date of the first one.
    if (known?.released && known.released <= line.date) continue;
    facts.set(who.id, { id: who.id, name: line.model_group || line.display_name, released: line.date, limited: line.accessibility === "Limited access" || line.accessibility === "Unreleased" });
  }
  return { results, index, facts: [...facts.values()], updated: newest([...index.map((p) => p.date), ...Object.values(results).flat().map((r) => r.date)]) };
}

export const epoch: Reader[] = [
  {
    source: "epoch",
    key: "archive",
    gives: SHEETS.map((s) => s.id),
    async load() {
      const archive = Buffer.from(await fetchBytes("https://epoch.ai/data/benchmark_data.zip", {}, 40_000));
      const files = unzipFiles(archive, [...SHEETS.map((s) => s.file), INDEX, MODELS]);
      return readArchive(new Map([...files].map(([name, body]) => [name, body.toString("utf8")])));
    },
  },
];
