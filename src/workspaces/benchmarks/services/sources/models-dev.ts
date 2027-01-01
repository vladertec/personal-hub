import "server-only";
import { fetchJson } from "@/lib/server/http";
import { identify } from "../../domain/names";
import type { Fact, Reader, Reading } from "./types";

interface Entry {
  id: string;
  name: string;
  release_date?: string;
  last_updated?: string;
  status?: string;
  modalities?: { input?: string[] };
  limit?: { context?: number; output?: number };
  cost?: { input?: number; output?: number; cache_read?: number; tiers?: { input: number; output: number; tier?: { type?: string; size?: number } }[] };
}

/** Prices, limits and inputs as the companies publish them. */
export function readCatalog(catalog: Record<string, { models: Record<string, Entry> } | undefined>): Reading {
  const facts: Fact[] = [];
  let updated: string | null = null;
  for (const provider of ["openai", "anthropic", "google"]) {
    // The plain name comes before its dated copies, which would only repeat it.
    const entries = Object.values(catalog[provider]?.models ?? {}).sort((a, b) => a.id.length - b.id.length);
    for (const m of entries) {
      const who = identify(m.id);
      if (!who || who.company !== provider || facts.some((f) => f.id === who.id)) continue;
      const long = m.cost?.tiers?.find((t) => t.tier?.type === "context" && t.tier.size);
      facts.push({
        id: who.id,
        name: m.name.replace(/ \(latest\)$/i, ""),
        released: m.release_date,
        retired: m.status === "deprecated",
        price:
          m.cost?.input && m.cost.output
            ? { input: m.cost.input, output: m.cost.output, cached: m.cost.cache_read ?? null, ...(long ? { longFrom: long.tier!.size, longInput: long.input, longOutput: long.output } : {}) }
            : undefined,
        context: m.limit?.context,
        maxOutput: m.limit?.output,
        inputs: m.modalities?.input,
      });
      if (m.last_updated && m.last_updated > (updated ?? "")) updated = m.last_updated;
    }
  }
  if (facts.length < 10) throw new Error("models.dev: the catalog has changed its form");
  return { facts, updated };
}

export const modelsDev: Reader[] = [{ source: "models-dev", key: "catalog", gives: [], load: async () => readCatalog(await fetchJson("https://models.dev/api.json", {}, 40_000)) }];
