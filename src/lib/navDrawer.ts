"use client";

import { useSyncExternalStore } from "react";

/** Whether the section drawer is open. The top bar opens it, the project shell draws it. */
let open = false;
const listeners = new Set<() => void>();

export function setNavDrawer(next: boolean) {
  if (open === next) return;
  open = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNavDrawer(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
}
