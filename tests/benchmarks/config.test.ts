import { describe, expect, it } from "vitest";
import { AREAS } from "@/workspaces/benchmarks/config/areas";
import { benchmark, BENCHMARKS, inArea, REPLACED } from "@/workspaces/benchmarks/config/benchmarks";
import { COSTED, SCENARIOS } from "@/workspaces/benchmarks/config/scenarios";
import { SOURCES } from "@/workspaces/benchmarks/config/sources";
import { READERS } from "@/workspaces/benchmarks/services/sources";

const texts = (o: { en: string; uk: string; ru: string }) => [o.en, o.uk, o.ru];
const unique = (ids: string[]) => expect(new Set(ids).size).toBe(ids.length);

describe("registry", () => {
  it("has a reader and a source for every test, once", () => {
    const given = new Set(READERS.flatMap((r) => r.gives));
    for (const b of BENCHMARKS) {
      expect(given, b.id).toContain(b.id);
      expect(SOURCES.some((s) => s.id === b.source), b.id).toBe(true);
      expect(b.url).toMatch(/^https:\/\//);
      for (const text of texts(b.what)) expect(text.length, b.id).toBeGreaterThan(10);
    }
    unique(BENCHMARKS.map((b) => b.id));
    unique(SOURCES.map((s) => s.id));
  });
  it("has at least one test in every area", () => {
    for (const a of AREAS) expect(inArea(a.id).length, a.id).toBeGreaterThan(0);
  });
  it("uses only known tests in the advice", () => {
    unique(SCENARIOS.map((s) => s.id));
    expect(SCENARIOS).toHaveLength(8);
    for (const id of [...COSTED, ...SCENARIOS.flatMap((s) => Object.keys(s.tests)), ...REPLACED.flatMap((r) => r.by)]) expect(benchmark(id), id).toBeDefined();
  });
});
