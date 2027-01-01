import "server-only";
import { cached, type Cached, type CacheOptions } from "@/lib/server/cache";

type Check<T> = CacheOptions<T>["check"];

/** An empty list is a failure that looks like an answer. It never takes the place of a good copy. */
const filled = <T>(loaded: T): T => {
  if (Array.isArray(loaded) && loaded.length === 0) throw new Error("The source sent an empty list");
  return loaded;
};

/** File cache plus the cross-instance cache. A failed refetch keeps the last good copy. */
export function remember<T>(key: string, ttlMs: number, fetcher: () => Promise<T>, check: Check<T> = filled): Promise<Cached<T>> {
  return cached(key, ttlMs, fetcher, { shared: true, check });
}

/** Short-lived prices. Each instance asks for itself, and keeps the last good copy for the others. */
export function rememberShort<T>(key: string, ttlMs: number, fetcher: () => Promise<T>, check: Check<T> = filled): Promise<Cached<T>> {
  return cached(key, ttlMs, fetcher, { lasting: true, failMs: 20_000, check });
}
