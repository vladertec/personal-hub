import "server-only";
import { cached, type Cached } from "@/lib/server/cache";

/** File cache plus the cross-instance cache. A failed refetch keeps the last good copy. */
export function remember<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<Cached<T>> {
  return cached(key, ttlMs, fetcher, { shared: true });
}

/** Short-lived prices. Memory and /tmp are enough; the next instance just asks again. */
export function rememberShort<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<Cached<T>> {
  return cached(key, ttlMs, fetcher);
}
