"use client";

import { useCallback, useSyncExternalStore } from "react";

/*
 * A tiny localStorage-backed store shared by all components.
 * Every hook using the same key sees the same value and re-renders on change.
 */

const listeners = new Set<() => void>();
const memory = new Map<string, unknown>();

function read<T>(key: string, initial: T): T {
  if (!memory.has(key)) {
    try {
      const raw = localStorage.getItem(key);
      memory.set(key, raw === null ? initial : JSON.parse(raw));
    } catch {
      memory.set(key, initial);
    }
  }
  return memory.get(key) as T;
}

function write<T>(key: string, value: T) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or a full store: the value still lasts until the page closes.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `initial` must be a stable reference (module-level constant), it is used as the server snapshot. */
export function usePersistentState<T>(key: string, initial: T) {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, initial),
    () => initial,
  );

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved = typeof next === "function" ? (next as (p: T) => T)(read(key, initial)) : next;
      write(key, resolved);
    },
    [key, initial],
  );

  return [value, set] as const;
}
