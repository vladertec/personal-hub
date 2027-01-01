import "server-only";
import { isIPv6 } from "node:net";

/**
 * Wrong passwords of one visitor. The count lives in the memory of the server that answers, which
 * stops a script at once. The hosting platform's firewall counts in front of all servers.
 */
const FREE = 5;
const WINDOW_MS = 15 * 60_000;
const FIRST_PAUSE_MS = 30_000;
const KEPT = 5_000;

interface Record {
  count: number;
  last: number;
  until: number;
}

const visitors = new Map<string, Record>();

/** One home has one address, or in IPv6 a whole block of them. */
export function visitorOf(address: string | null): string {
  const first = address?.split(",")[0].trim() || "local";
  if (!isIPv6(first) || first.toLowerCase().startsWith("::ffff:")) return first;
  const [head, tail] = first.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const all = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return all.slice(0, 4).map((part) => parseInt(part || "0", 16).toString(16)).join(":");
}

/** A quarter of an hour without a try, counted from the end of the last pause, clears the count. */
const quiet = (r: Record, now: number) => now - Math.max(r.last, r.until) > WINDOW_MS;

/** Takes one attempt, before the password is checked, so that many at the same moment count too. Returns the pause in ms, or 0. */
export function takeAttempt(visitor: string, now = Date.now()): number {
  if (visitors.size > KEPT) for (const [key, r] of visitors) if (quiet(r, now)) visitors.delete(key);
  const known = visitors.get(visitor);
  if (known && known.until > now) return known.until - now;
  const count = known && !quiet(known, now) ? known.count + 1 : 1;
  // Five free tries, then half a minute, one, two, four and so on up to a quarter of an hour.
  const pause = count < FREE ? 0 : Math.min(WINDOW_MS, FIRST_PAUSE_MS * 2 ** (count - FREE));
  visitors.set(visitor, { count, last: now, until: now + pause });
  return 0;
}

/** For a try that was not judged, because the server was busy: it costs nothing. */
export function returnAttempt(visitor: string) {
  const known = visitors.get(visitor);
  if (known) visitors.set(visitor, { ...known, count: known.count - 1, until: 0 });
}

export const forgetAttempts = (visitor: string) => void visitors.delete(visitor);
/** The pause that the last wrong try has started, in ms. */
export const pauseOf = (visitor: string, now = Date.now()) => Math.max(0, (visitors.get(visitor)?.until ?? 0) - now);
