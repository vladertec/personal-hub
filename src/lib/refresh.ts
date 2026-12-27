"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

/**
 * One refresh clock per workspace.
 * The top bar talks to this module by slug. A page registers only the requests
 * it has mounted, so a click never reloads another project or a hidden section.
 */
const RefreshScopeContext = createContext<string | null>(null);

export function RefreshScope({ id, children }: { id: string; children: ReactNode }) {
  return createElement(RefreshScopeContext.Provider, { value: id }, children);
}

export function useRefreshScope() {
  return useContext(RefreshScopeContext);
}

type Task = () => Promise<boolean>;

interface Scope {
  updatedAt: number | null;
  refreshing: boolean;
  tasks: Set<Task>;
  listeners: Set<() => void>;
}

const scopes = new Map<string, Scope>();

function scopeFor(id: string): Scope {
  let scope = scopes.get(id);
  if (!scope) {
    scope = { updatedAt: null, refreshing: false, tasks: new Set(), listeners: new Set() };
    scopes.set(id, scope);
  }
  return scope;
}

function emit(scope: Scope) {
  for (const listener of scope.listeners) listener();
}

function storageKey(id: string) {
  return `ph.updated:${id}`;
}

function readStored(id: string): number | null {
  try {
    const n = Number(sessionStorage.getItem(storageKey(id)));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function writeStored(id: string, at: number) {
  try {
    sessionStorage.setItem(storageKey(id), String(at));
  } catch {
    // The clock still updates in memory for this visit.
  }
}

/** Records a successful fetch. Ignored while a button refresh is collecting its own result. */
export function noteFresh(id: string, at: number) {
  const scope = scopeFor(id);
  if (scope.refreshing) return;
  if (scope.updatedAt !== null && at <= scope.updatedAt) return;
  scope.updatedAt = at;
  writeStored(id, at);
  emit(scope);
}

/** Mounted data hooks register here and unregister on cleanup. */
export function registerRefresh(id: string, task: Task) {
  const scope = scopeFor(id);
  scope.tasks.add(task);
  emit(scope);
  return () => {
    scope.tasks.delete(task);
    emit(scope);
  };
}

/** Refetches only the tasks currently registered for this workspace. */
export async function refreshWorkspace(id: string) {
  const scope = scopeFor(id);
  if (scope.refreshing || scope.tasks.size === 0) return;
  scope.refreshing = true;
  emit(scope);
  const tasks = [...scope.tasks];
  const results = await Promise.all(tasks.map((task) => task().catch(() => false)));
  if (results.length > 0 && results.every(Boolean)) {
    scope.updatedAt = Date.now();
    writeStored(id, scope.updatedAt);
  }
  scope.refreshing = false;
  emit(scope);
}

const EMPTY = { updatedAt: null as number | null, refreshing: false, hasTasks: false };

/** Top-bar view of one workspace clock. `id` null hides the control (the home page). */
export function useWorkspaceRefresh(id: string | null) {
  const [snap, setSnap] = useState(EMPTY);

  useEffect(() => {
    if (!id) {
      setSnap(EMPTY);
      return;
    }
    const scope = scopeFor(id);
    if (scope.updatedAt === null) {
      const stored = readStored(id);
      if (stored) scope.updatedAt = stored;
    }
    const pull = () => setSnap({ updatedAt: scope.updatedAt, refreshing: scope.refreshing, hasTasks: scope.tasks.size > 0 });
    pull();
    scope.listeners.add(pull);
    return () => {
      scope.listeners.delete(pull);
    };
  }, [id]);

  const refresh = useCallback(() => (id ? refreshWorkspace(id) : Promise.resolve()), [id]);
  return { ...snap, refresh };
}
