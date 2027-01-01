import "server-only";
import { fetchJson } from "@/lib/server/http";
import { identify } from "../../domain/names";
import type { Fact, Reader, Reading } from "./types";

interface Entry {
  id: string;
  created?: number;
  benchmarks?: { artificial_analysis?: { intelligence_index?: number | null; coding_agent_index?: number | null } };
}

/** The open list of models. It repeats the indices of Artificial Analysis. */
export function readModels(list: { data: Entry[] }): Reading {
  const facts: Fact[] = [];
  for (const m of list.data) {
    const who = m.id.includes(":") ? null : identify(m.id);
    if (!who) continue;
    const aa = m.benchmarks?.artificial_analysis;
    if (aa?.intelligence_index != null) facts.push({ id: who.id, aa: { intelligence: aa.intelligence_index, coding: aa.coding_agent_index ?? null } });
  }
  if (!facts.length) throw new Error("OpenRouter: no model of the three companies found");
  return { facts, updated: new Date(1000 * Math.max(...list.data.map((m) => m.created ?? 0))).toISOString().slice(0, 10) };
}

export const openrouter: Reader[] = [{ source: "openrouter", key: "models", gives: [], load: async () => readModels(await fetchJson("https://openrouter.ai/api/v1/models", {}, 20_000)) }];
