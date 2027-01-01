import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidateTag, unstable_cache } from "next/cache";
import { after } from "next/server";

// Vercel's filesystem is read-only except /tmp, and /tmp does not survive a new instance.
const CACHE_DIR = process.env.VERCEL ? path.join("/tmp", "personal-hub-cache") : path.join(process.cwd(), ".cache");

interface Entry<T> {
  savedAt: number;
  data: T;
}

const memory = new Map<string, Entry<unknown>>();
/** Ten thousand companies can be searched. The ones asked for longest ago stay on the disk only. */
const MOST_IN_MEMORY = 600;

function hold(key: string, entry: Entry<unknown>) {
  memory.delete(key);
  memory.set(key, entry);
  if (memory.size > MOST_IN_MEMORY) memory.delete(memory.keys().next().value!);
}
const inflight = new Map<string, Promise<unknown>>();
const fetching = new Map<string, Promise<unknown>>();

// True only while a route handles an explicit refresh click. Normal page loads stay cached.
const freshRequest = new AsyncLocalStorage<boolean>();

/** Runs `fn` with the server caches skipped when `fresh` is true. */
export function runWithFresh<T>(fresh: boolean, fn: () => Promise<T>): Promise<T> {
  return freshRequest.run(fresh, fn);
}

function fileFor(key: string) {
  const hash = createHash("sha1").update(key).digest("hex").slice(0, 20);
  return path.join(CACHE_DIR, `${hash}.json`);
}

async function readEntry<T>(key: string): Promise<Entry<T> | null> {
  const hit = memory.get(key) as Entry<T> | undefined;
  if (hit) return hit;
  try {
    const entry = JSON.parse(await readFile(fileFor(key), "utf8")) as Entry<T>;
    hold(key, entry);
    return entry;
  } catch {
    return null;
  }
}

let lastPrune = 0;

/** Drops cache files older than a week. Runs at most once an hour, off the request path. */
function pruneOldFiles() {
  const now = Date.now();
  if (now - lastPrune < HOUR) return;
  lastPrune = now;
  const cutoff = now - 7 * 24 * HOUR;
  void (async () => {
    try {
      const names = await readdir(CACHE_DIR);
      await Promise.all(
        names.map(async (name) => {
          const file = path.join(CACHE_DIR, name);
          const info = await stat(file);
          if (info.mtimeMs < cutoff) await unlink(file);
        }),
      );
    } catch {
      // An empty cache directory is fine.
    }
  })();
}

async function writeEntry<T>(key: string, entry: Entry<T>) {
  hold(key, entry);
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(fileFor(key), JSON.stringify(entry));
    pruneOldFiles();
  } catch {
    // Disk cache is best-effort; memory cache still works.
  }
}

/** One request to the publisher per key, however many callers wait for it. */
function fetchOnce<T>(key: string, fetcher: () => Promise<T>): Promise<Entry<T>> {
  let running = fetching.get(key) as Promise<Entry<T>> | undefined;
  if (!running) {
    running = fetcher()
      .then((data) => ({ savedAt: Date.now(), data }))
      .finally(() => fetching.delete(key));
    fetching.set(key, running);
  }
  return running;
}

/**
 * The hosting platform's cache, which outlives an instance and its /tmp.
 * It answers with an expired copy while it refreshes, so the time of the real
 * download travels with the data and is never replaced by the time of reading.
 */
async function throughPlatform<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<Entry<T>> {
  const tag = `feed:${key}`;
  if (freshRequest.getStore() === true) {
    const entry = await fetchOnce(key, fetcher);
    try {
      revalidateTag(tag);
    } catch {
      // Outside a request there is no shared cache to clear.
    }
    return entry;
  }

  let own: Entry<T> | undefined;
  let failure: unknown;
  const load = async () => {
    try {
      own = await fetchOnce(key, fetcher);
      return own;
    } catch (error) {
      failure = error;
      throw error;
    }
  };
  try {
    return await unstable_cache(load, ["entry", key], { revalidate: Math.round(ttlMs / 1000), tags: [tag] })();
  } catch {
    if (failure) throw failure;
    // The platform cache refused the item (size limit) or does not exist here (tests).
    return own ?? load();
  }
}

/**
 * The last good copy, for an instance that starts on the very day a source is down, or for a new
 * version of the hub that has not calculated anything yet. Written once in a few hours at most. All
 * calls use this one function, because the platform tells entries apart by the source text of the
 * callback.
 */
const cell = <T>(key: string, make: () => Promise<Entry<T>>) => unstable_cache(() => make(), ["last", key], { revalidate: 3 * 3600 })();

async function lastElsewhere<T>(key: string): Promise<Entry<T> | null> {
  try {
    return await cell<T>(key, () => Promise.reject(new Error(`No copy of ${key}`)));
  } catch {
    return null;
  }
}

export interface Cached<T> {
  data: T;
  savedAt: number;
  stale: boolean;
}

export interface CacheOptions<T = unknown> {
  /** A refresh click reuses a copy younger than this. Protects slow or rate-limited publishers. */
  minAgeMs?: number;
  /** After a failure, wait this long before asking the publisher again. */
  failMs?: number;
  /** Answer with a copy up to this old at once, and refresh it after the response is sent. */
  swrMs?: number;
  /** Also keep it in the hosting platform's cache, for data that is worth sharing between instances. */
  shared?: boolean;
  /** For data too short-lived to share: other instances still get the last good copy when the source fails. */
  lasting?: boolean;
  /**
   * A name that stays the same from one version of the hub to the next, for answers whose key does
   * not. The first reader of a new version gets the last answer under this name at once, marked as
   * old, and the new one is calculated after the response.
   */
  heirOf?: string;
  /** Looks at a new download next to the last good copy. Throwing refuses it, and the last good copy stays. */
  check?: (loaded: T, before?: T) => T;
}

const failures = new Map<string, { at: number; error: unknown }>();

/** Joins a download that is already running for this key, or starts one. */
function download<T>(key: string, ttlMs: number, fetcher: () => Promise<T>, options: CacheOptions<T>): Promise<Entry<T>> {
  let pending = inflight.get(key) as Promise<Entry<T>> | undefined;
  if (!pending) {
    pending = (async () => {
      try {
        let entry = options.shared ? await throughPlatform(key, ttlMs, fetcher) : await fetchOnce(key, fetcher);
        if (Date.now() - entry.savedAt > Math.max(ttlMs, options.swrMs ?? 0)) entry = await fetchOnce(key, fetcher);
        failures.delete(key);
        await writeEntry(key, entry);
        if (options.lasting) runAfterResponse(cell(key, () => Promise.resolve(entry)));
        // Waited for, because the calculation itself may already run after the response.
        if (options.heirOf) await cell(options.heirOf, () => Promise.resolve(entry)).catch(() => undefined);
        return entry;
      } catch (error) {
        failures.set(key, { at: Date.now(), error });
        throw error;
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, pending);
  }
  return pending;
}

/** Keeps a serverless instance alive for work that outlives the response. */
function runAfterResponse(work: Promise<unknown>) {
  const settled = work.catch(() => undefined);
  try {
    after(() => settled);
  } catch {
    // Outside a request (tests, scripts) the promise simply runs.
  }
}

/** Settles when the answer has been sent, or at once outside a request. */
function responseSent(): Promise<void> {
  return new Promise((done) => {
    try {
      after(() => done());
    } catch {
      done();
    }
  });
}

/**
 * For a version of the hub that has no answer of its own yet: the last one of the version before, or
 * null when the own one is there or nothing was left behind. The calculation waits until the answer
 * has been sent, because on a server that has just started the two would slow each other down. The
 * old answer is looked up out here: inside a calculation the platform's cache does not read itself.
 */
async function inherited<T>(key: string, name: string, start: (wait: () => Promise<void>) => Promise<Entry<T>>): Promise<{ before: Entry<T> | null; running: Promise<Entry<T>> }> {
  const joined = inflight.has(key);
  const sent = responseSent();
  const last = lastElsewhere<T>(name);
  let hand: (entry: Entry<T> | null) => void = () => undefined;
  const handed = new Promise<Entry<T> | null>((done) => (hand = done));
  const running = start(async () => {
    const before = await last;
    hand(before);
    if (before) await sent;
  });
  const own = running.then(() => null);
  return { before: await Promise.race([joined ? last : handed, own]), running };
}

/**
 * Returns fresh data when the TTL allows, otherwise refetches.
 * If the refetch fails, the last successful value is returned with `stale: true`.
 */
export async function cached<T>(key: string, ttlMs: number, ask: () => Promise<T>, options: CacheOptions<T> = {}): Promise<Cached<T>> {
  const existing = await readEntry<T>(key);
  const { check } = options;
  const fetcher = check ? async () => check(await ask(), existing?.data) : ask;
  const fresh = freshRequest.getStore() === true;
  const age = existing ? Date.now() - existing.savedAt : Infinity;
  const reuse = fresh ? (options.minAgeMs ?? 0) : ttlMs;
  if (existing && age < reuse) return { data: existing.data, savedAt: existing.savedAt, stale: false };

  const failure = failures.get(key);
  if (!fresh && failure && Date.now() - failure.at < (options.failMs ?? 0)) {
    if (existing) return { data: existing.data, savedAt: existing.savedAt, stale: true };
    throw failure.error;
  }

  if (!fresh && existing && age < (options.swrMs ?? 0)) {
    runAfterResponse(download(key, ttlMs, fetcher, options));
    return { data: existing.data, savedAt: existing.savedAt, stale: false };
  }

  try {
    if (!fresh && !existing && options.heirOf) {
      const { before, running } = await inherited<T>(key, options.heirOf, (wait) => download(key, ttlMs, () => wait().then(fetcher), options));
      if (before) {
        runAfterResponse(running);
        return { ...before, stale: true };
      }
      return { ...(await running), stale: false };
    }
    const entry = await download(key, ttlMs, fetcher, options);
    return { ...entry, stale: false };
  } catch (err) {
    const last = existing ?? (options.lasting ? await lastElsewhere<T>(key) : null);
    if (last) return { data: last.data, savedAt: last.savedAt, stale: true };
    throw err;
  }
}

export const HOUR = 60 * 60 * 1000;
