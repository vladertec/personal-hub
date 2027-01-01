"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import { visiblePath } from "./lang";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The part of the address after "?". useSearchParams() would make the server
 * leave the whole page out, because it cannot know the query. This one starts
 * empty, so the page arrives drawn, and takes the real value right after.
 */
export function useQuery(): URLSearchParams {
  const text = useSyncExternalStore(subscribe, () => window.location.search, () => "");
  return useMemo(() => new URLSearchParams(text), [text]);
}

/** Tells useQuery about every change of the address. Rendered once, inside a Suspense of its own. */
export function QueryWatcher() {
  const search = useSearchParams();
  useLayoutEffect(() => listeners.forEach((listener) => listener()), [search]);
  return null;
}

/** Changes the filters in the address at once, without asking the server for a page that is already here. */
export function changeQuery(patch: Record<string, string | null | undefined>) {
  const { pathname, search } = window.location;
  const next = new URLSearchParams(search);
  for (const [key, value] of Object.entries(patch)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  const text = next.toString();
  window.history.replaceState(null, "", text ? `${pathname}?${text}` : pathname);
  listeners.forEach((listener) => listener());
}

export const usePath = (): string => visiblePath(usePathname());
