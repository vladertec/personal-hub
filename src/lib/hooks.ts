"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { deleteStored, readStored, writeStored } from "./clientStore";
import { fetchDashboard } from "./data/load";
import { refreshMs } from "./freshness";
import { DEFAULT_PERIOD, PERIODS } from "./periods";
import { usePath, useQuery } from "./query";
import { noteFresh, registerRefresh, useRefreshScope } from "./refresh";
import { DEFAULT_REGION, isRegion } from "./regions";
import type { PeriodId, RegionId, SeriesResult, ViewId } from "./types";

export interface ViewState {
  region: RegionId;
  period: PeriodId;
  view: ViewId;
  /** False when the link does not name one, so a page may pick what suits its data. */
  regionSet: boolean;
  periodSet: boolean;
}

/**
 * Region / period / chart type live in the URL (?region=eu&period=1y&view=line),
 * so every view is shareable. Updates use router.replace — no full page reload.
 */
export function useViewState(defaultView: ViewId = "line") {
  const search = useQuery();
  const router = useRouter();
  const pathname = usePath();

  const r = search.get("region");
  const p = search.get("period");
  const v = search.get("view");

  const periodSet = PERIODS.some((x) => x.id === p);
  const state: ViewState = {
    region: isRegion(r) ? r : DEFAULT_REGION,
    period: periodSet ? (p as PeriodId) : DEFAULT_PERIOD,
    regionSet: isRegion(r),
    periodSet,
    view: v === "heatmap" || v === "line" || v === "bars" ? v : defaultView,
  };

  const update = useCallback(
    (patch: Record<string, string | undefined>) => {
      const next = new URLSearchParams(search.toString());
      for (const [k, val] of Object.entries(patch)) {
        if (val === undefined || val === "") next.delete(k);
        else next.set(k, val);
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [search, router, pathname],
  );

  return { ...state, update, search };
}

interface Cached<T> {
  savedAt: number;
  data: T;
}

const memory = new Map<string, Cached<unknown>>();
const pending = new Map<string, Promise<unknown>>();
// Bumped by a refresh so a slower original request cannot overwrite the new copy.
const generation = new Map<string, number>();

const MINUTE = 60_000;

/** All series in a response, whichever endpoint it came from. */
function seriesOf(data: unknown): SeriesResult[] {
  const series = (data as { series?: unknown } | null | undefined)?.series;
  if (!series || typeof series !== "object") return [];
  const list = Array.isArray(series) ? series : Object.values(series);
  return list.filter((s): s is SeriesResult => !!s && typeof s === "object" && "observations" in s);
}

/** Prices follow the clock. Statistics follow the fastest publication calendar in the response. */
function ttlFor(url: string, data: unknown): number {
  if (url.startsWith("/api/crypto/overview") || url.startsWith("/api/crypto/market")) return MINUTE;
  if (url.startsWith("/api/crypto")) return 5 * MINUTE;
  if (url.startsWith("/api/sweden")) return 30 * MINUTE;
  if (url.startsWith("/api/market")) return 15 * MINUTE;
  if (url.startsWith("/api/pulse")) return 30 * MINUTE;
  const series = seriesOf(data);
  if (series.length === 0) return 5 * MINUTE;
  // Nothing arrived at all: the next visit should ask again.
  if (series.every((s) => s.observations.length === 0)) return MINUTE / 4;
  if (series.some((s) => s.error || s.stale)) return 5 * MINUTE;
  return Math.min(...series.map((s) => refreshMs(s.frequency))) / 2;
}

function remember<T>(url: string, data: T) {
  const entry = { savedAt: Date.now(), data };
  memory.set(url, entry);
  void writeStored(url, entry);
}

async function readWarm<T>(url: string): Promise<Cached<T> | null> {
  const hit = memory.get(url) as Cached<T> | undefined;
  if (hit) return hit;
  const stored = (await readStored(url)) as Cached<T> | null;
  if (stored && !memory.has(url)) memory.set(url, stored);
  return stored;
}

/** Keep the last copy, but say it is stale, when a refresh fails. */
function markStale<T>(data: T): T {
  if (!data || typeof data !== "object") return data;
  const record = data as { stale?: boolean; series?: unknown };
  if (seriesOf(data).length > 0) {
    const series = Array.isArray(record.series)
      ? record.series.map((s) => ({ ...s, stale: true }))
      : Object.fromEntries(Object.entries(record.series as Record<string, SeriesResult>).map(([k, s]) => [k, { ...s, stale: true }]));
    return { ...record, series } as T;
  }
  if ("stale" in record) return { ...record, stale: true } as T;
  return data;
}

/** A response that is only the previous copy, or an error, is not a successful refresh. */
function succeeded(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const record = data as { stale?: boolean; status?: string };
  if (record.stale || record.status === "error") return false;
  return !seriesOf(data).some((s) => s.stale);
}

async function load<T>(url: string, fresh = false): Promise<{ data: T; current: boolean }> {
  const gen = fresh ? (generation.get(url) ?? 0) + 1 : (generation.get(url) ?? 0);
  if (fresh) {
    generation.set(url, gen);
    pending.delete(url);
  } else if (!generation.has(url)) {
    generation.set(url, gen);
  }

  let p = (fresh ? undefined : pending.get(url)) as Promise<T> | undefined;
  if (!p) {
    const requestGen = generation.get(url)!;
    p = fetchDashboard(url, { fresh }).then((data) => {
      if (generation.get(url) === requestGen) remember(url, data);
      return data as T;
    });
    pending.set(url, p);
  }
  try {
    const data = await p;
    return { data, current: generation.get(url) === gen };
  } finally {
    if (pending.get(url) === p) pending.delete(url);
  }
}

/**
 * Cached response first. When it is older than its TTL, it stays on screen
 * while a refresh runs. A failed refresh keeps that copy and marks it stale.
 */
export function useApi<T>(url: string | null) {
  const workspace = useRefreshScope();
  const [state, setState] = useState<{ url: string | null; data?: T; error?: string }>(() => {
    const hit = url ? (memory.get(url) as Cached<T> | undefined) : undefined;
    return { url, data: hit?.data };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;

    const run = async () => {
      const warm = await readWarm<T>(url);
      if (cancelled) return;
      if (warm) setState({ url, data: warm.data });
      if (warm && attempt === 0 && Date.now() - warm.savedAt < ttlFor(url, warm.data)) {
        if (workspace && succeeded(warm.data)) noteFresh(workspace, warm.savedAt);
        return;
      }
      try {
        const { data, current } = await load<T>(url);
        if (cancelled || !current) return;
        setState({ url, data });
        if (workspace && succeeded(data)) noteFresh(workspace, Date.now());
      } catch (e) {
        if (cancelled) return;
        if (warm) setState({ url, data: markStale(warm.data) });
        else setState({ url, error: e instanceof Error ? e.message : String(e) });
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [url, attempt, workspace]);

  // The button refreshes this URL only. State stays put until the new copy arrives.
  useEffect(() => {
    if (!url || !workspace) return;
    let alive = true;
    const unregister = registerRefresh(workspace, async () => {
      try {
        const { data, current } = await load<T>(url, true);
        if (!alive || !current) return false;
        setState({ url, data });
        return succeeded(data);
      } catch (e) {
        if (!alive) return false;
        const warm = await readWarm<T>(url);
        if (!alive) return false;
        if (warm) setState({ url, data: markStale(warm.data) });
        else setState({ url, error: e instanceof Error ? e.message : String(e) });
        return false;
      }
    });
    return () => {
      alive = false;
      unregister();
    };
  }, [url, workspace]);

  const current = state.url === url;
  return {
    data: current ? state.data : undefined,
    /** Previous URL's data, so the chart stays put while the next request runs. */
    previous: current ? undefined : state.data,
    error: current ? state.error : undefined,
    loading: !!url && (!current || (!state.data && !state.error)),
    retry: () => {
      if (!url) return;
      memory.delete(url);
      void deleteStored(url).then(() => setAttempt((a) => a + 1));
    },
  };
}
