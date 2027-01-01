import "server-only";
import { DATA_VERSION } from "@/lib/dataVersion";
import { cached, HOUR } from "@/lib/server/cache";
import { SOURCES, type SourceId } from "../config/sources";
import { buildModels } from "../domain/catalog";
import type { Board, Result, SourceState } from "../domain/types";
import { READERS, type Reader, type Reading } from "./sources";

const DAY = 24 * HOUR;
/** Goes up when the readers change what they return, so an old copy is not mistaken for a new one. */
const FORM = 1;
const key = (name: string) => `${DATA_VERSION}:benchmarks:${FORM}:${name}`;

const read = (r: Reader) => cached(key(`${r.source}:${r.key}`), 12 * HOUR, r.load, { minAgeMs: HOUR / 2, failMs: HOUR / 6, swrMs: 14 * DAY, shared: true });

type Outcome = { reader: Reader; reading?: Reading; savedAt?: number; stale?: boolean; error?: string };

function stateOf(source: SourceId, outcomes: Outcome[]): SourceState {
  const own = outcomes.filter((o) => o.reader.source === source);
  const good = own.filter((o) => o.reading);
  const failed = own.find((o) => o.error);
  return {
    id: source,
    fetchedAt: good.length ? new Date(Math.min(...good.map((o) => o.savedAt!))).toISOString() : null,
    updated: good.map((o) => o.reading!.updated).filter((d): d is string => !!d).sort().at(-1) ?? null,
    stale: good.some((o) => o.stale),
    ...(failed ? { error: failed.error } : {}),
  };
}

/** Joins everything the sources say into one board. A source that fails leaves only its own rows empty. */
async function compose(): Promise<Board> {
  const outcomes: Outcome[] = await Promise.all(
    READERS.map(async (reader) => {
      try {
        const copy = await read(reader);
        return { reader, reading: copy.data, savedAt: copy.savedAt, stale: copy.stale };
      } catch (error) {
        return { reader, error: error instanceof Error ? error.message : String(error) };
      }
    }),
  );

  const all: Record<string, Result[]> = {};
  for (const { reading } of outcomes) Object.assign(all, reading?.results);
  const index = outcomes.flatMap((o) => o.reading?.index ?? []);
  const facts = outcomes.flatMap((o) => (o.reading?.facts ?? []).map((fact) => ({ source: o.reader.source, fact })));
  const models = buildModels(facts, index, all);
  if (!models.length) throw new Error("No source of the model catalog answers");

  const released = new Map(models.map((m) => [m.id, m.released]));
  const results: Board["results"] = {};
  for (const [id, list] of Object.entries(all)) {
    results[id] = list
      .filter((r) => released.has(r.model))
      // Makers let some testers in weeks before the release. A test long before it is a wrong date.
      .map(({ date, ...r }) => (date && Date.parse(released.get(r.model)!) - Date.parse(date) < 60 * DAY ? { ...r, date } : r))
      .sort((a, b) => b.value - a.value);
  }

  return {
    models,
    results,
    index: index.sort((a, b) => a.date.localeCompare(b.date)),
    sources: SOURCES.filter((s) => READERS.some((r) => r.source === s.id)).map((s) => stateOf(s.id, outcomes)),
    fetchedAt: new Date().toISOString(),
    stale: false,
  };
}

export async function getBoard(): Promise<Board> {
  const copy = await cached(key(`board:${process.env.NEXT_PUBLIC_BUILD ?? ""}`), HOUR / 2, compose, { minAgeMs: HOUR / 12, failMs: HOUR / 60, swrMs: 7 * DAY, shared: true });
  return { ...copy.data, stale: copy.stale };
}
