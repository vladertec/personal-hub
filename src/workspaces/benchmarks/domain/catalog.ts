import type { CompanyId } from "../config/companies";
import type { SourceId } from "../config/sources";
import { parts } from "./names";
import type { IndexPoint, Model, Price, Result } from "./types";

/** What a source knows about a model besides test results. */
export interface Fact {
  id: string;
  name?: string;
  released?: string;
  limited?: boolean;
  retired?: boolean;
  price?: Price;
  context?: number;
  maxOutput?: number;
  inputs?: string[];
  aa?: { intelligence: number | null; coding: number | null };
  speed?: { tokens: number; first: number | null };
}

/** Older models stay on the index chart only. */
const FIRST_DAY = "2025-01-01";

const companyOf = (id: string): CompanyId => (id.startsWith("claude-") ? "anthropic" : id.startsWith("gemini-") ? "google" : "openai");

/**
 * Puts the catalog together from all sources. A model needs a name, a release date and at least one measurement,
 * so test copies and typing mistakes of the sources never become models of their own.
 */
export function buildModels(facts: { source: SourceId; fact: Fact }[], index: IndexPoint[], results: Record<string, Result[]>): Model[] {
  const known = new Map<string, Fact & { speedFrom?: SourceId }>();
  for (const { source, fact } of facts) {
    const at = known.get(fact.id) ?? { id: fact.id };
    const { released, name, speed, ...rest } = fact;
    for (const [key, value] of Object.entries(rest)) if (value != null && value !== false) Object.assign(at, { [key]: value });
    // The first date stays: a price list may give the day of a later copy. The last name wins: price lists use the official one.
    at.released ??= released;
    at.name = name ?? at.name;
    if (speed) Object.assign(at, { speed, speedFrom: source });
    known.set(fact.id, at);
  }

  const measured = new Set(Object.values(results).flatMap((list) => list.map((r) => r.model)));
  const onIndex = new Map(index.map((p) => [p.model, p]));
  const models: Model[] = [];
  for (const fact of known.values()) {
    if (!fact.name || !fact.released || fact.released < FIRST_DAY || !(measured.has(fact.id) || onIndex.has(fact.id))) continue;
    const company = companyOf(fact.id);
    const name = fact.name.replace(/\s*\bPreview\b.*$/i, "").replace(/\s*\(.*\)$/, "").trim();
    const point = onIndex.get(fact.id);
    models.push({
      id: fact.id,
      name,
      company,
      ...parts(name, company),
      released: fact.released,
      access: fact.limited || point?.limited ? "limited" : "open",
      retired: fact.retired ?? false,
      current: false,
      price: fact.price ?? null,
      context: fact.context ?? null,
      maxOutput: fact.maxOutput ?? null,
      inputs: fact.inputs ?? [],
      index: point && { value: point.value, low: point.low, high: point.high },
      aa: fact.aa,
      speed: fact.speed && { ...fact.speed, source: fact.speedFrom! },
    });
  }
  markCurrent(models);
  return models.sort((a, b) => b.released.localeCompare(a.released) || a.name.localeCompare(b.name));
}

/**
 * Current is the newest model of every line in the newest generation of its company.
 * A model without a number belongs to that generation if it came out after its first model.
 */
function markCurrent(models: Model[]) {
  for (const company of new Set(models.map((m) => m.company))) {
    const own = models.filter((m) => m.company === company && !m.retired);
    const generation = Math.max(...own.map((m) => Math.floor(m.version ?? 0)));
    const begun = own.filter((m) => Math.floor(m.version ?? 0) === generation).map((m) => m.released).sort()[0];
    const newest = new Map<string, Model>();
    for (const m of own) {
      if (m.version == null ? m.released < begun : Math.floor(m.version) < generation) continue;
      const rival = newest.get(m.line);
      if (!rival || m.released > rival.released) newest.set(m.line, m);
    }
    for (const m of newest.values()) m.current = true;
  }
}

/** Three parts of input to one part of output, the usual way to join two prices into one. */
export const blended = (price: Pick<Price, "input" | "output">) => (3 * price.input + price.output) / 4;

/** The model before this one: the same line, or else the last model of another generation at the nearest price. */
export function predecessor(model: Model, models: Model[]): Model | null {
  const earlier = models.filter((m) => m.company === model.company && m.released < model.released && m.access === model.access).sort((a, b) => b.released.localeCompare(a.released));
  const line = earlier.find((m) => m.line === model.line);
  if (line || !model.price) return line ?? null;
  const price = blended(model.price);
  const distance = (m: Model) => Math.abs(Math.log(blended(m.price!) / price));
  const similar = earlier.filter((m) => m.price && m.version !== model.version && distance(m) <= Math.log(2));
  return similar.sort((a, b) => distance(a) - distance(b) || b.released.localeCompare(a.released))[0] ?? null;
}
