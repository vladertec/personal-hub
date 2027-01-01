"use client";

import { capCurrency } from "@/lib/currency";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDashboard } from "@/lib/data/load";
import { noteFresh, registerRefresh, useRefreshScope } from "@/lib/refresh";
import { onWake } from "@/lib/wake";
import type { ChunkResponse, ListingCompany, ListingsResponse, MarketItem, Observation, PeriodId, QuoteSnapshot, RegionId } from "@/lib/types";

/** Companies in the first answer. The rest, ten thousand of them, load for a search or a longer map. */
export const FIRST_COMPANIES = 300;
const CHUNK = 30;
const WORKERS = 2;
const LIST_TTL = 60 * 60 * 1000;
const SECOND_TRY = 30_000;
const CHUNK_TTL = 15 * 60 * 1000;
const FAILED_PAUSE = 60_000;

interface SlimQuote {
  exchange: string;
  currency: string;
  price: number | null;
  marketCap: number | null;
  marketCapUsd: number | null;
  changePct: number | null;
  firstDate: string | null;
  partial: boolean;
}

interface CacheEntry {
  at: number;
  data: unknown;
}

const memory = new Map<string, CacheEntry>();

function readLocal<T>(key: string, ttl: number): T | null {
  const hit = memory.get(key);
  if (!hit || Date.now() - hit.at > ttl) return null;
  return hit.data as T;
}

function writeLocal(key: string, data: unknown) {
  memory.set(key, { at: Date.now(), data });
}

async function loadJson<T>(url: string, fresh: boolean, ttl: number): Promise<T> {
  if (!fresh) {
    const hit = readLocal<T>(url, ttl);
    if (hit) return hit;
  }
  const data = (await fetchDashboard(url, { fresh })) as T;
  writeLocal(url, data);
  return data;
}

/** `null` means the chunk could not be priced. */
async function loadChunk(symbols: string[], period: PeriodId, fresh: boolean): Promise<ChunkResponse | null> {
  const url = `/api/market/chunk?period=${period}&symbols=${encodeURIComponent(symbols.join(","))}`;
  try {
    return await loadJson<ChunkResponse>(url, fresh, CHUNK_TTL);
  } catch {
    return null;
  }
}

export function toMarketItem(company: ListingCompany, quote?: SlimQuote): MarketItem {
  // The listing cap is dollars. Don't label it with the stock's trading currency.
  const fromQuote = quote?.marketCap != null;
  return {
    ...company,
    exchange: quote?.exchange ?? "",
    currency: quote?.currency || (company.feedCapUsd != null ? "USD" : ""),
    price: quote?.price ?? null,
    marketCap: fromQuote ? quote.marketCap : company.feedCapUsd,
    capCurrency: fromQuote ? capCurrency(quote.currency) || "USD" : "USD",
    marketCapUsd: quote?.marketCapUsd ?? company.feedCapUsd,
    changePct: quote?.changePct ?? null,
    firstDate: quote?.firstDate ?? null,
    partial: quote?.partial ?? false,
  };
}

function slim(quote: QuoteSnapshot): SlimQuote {
  return {
    exchange: quote.exchange,
    currency: quote.currency,
    price: quote.price,
    marketCap: quote.marketCap,
    marketCapUsd: quote.marketCapUsd,
    changePct: quote.changePct,
    firstDate: quote.firstDate,
    partial: quote.partial,
  };
}

/** Pricing state for one region + period. A new one replaces it; late answers for the old one are dropped. */
interface Job {
  gen: number;
  fresh: boolean;
  queue: string[];
  requested: Set<string>;
  active: number;
  chunks: number;
  failed: number;
  stale: boolean;
  done: (() => void)[];
}

function newJob(gen: number, fresh: boolean): Job {
  return { gen, fresh, queue: [], requested: new Set(), active: 0, chunks: 0, failed: 0, stale: false, done: [] };
}

export interface WideMarket {
  /** Every listed company, largest market cap first. Prices are filled only for symbols passed to `request`. */
  companies: ListingCompany[];
  quoteOf: (symbol: string) => SlimQuote | undefined;
  series: Record<string, Observation[]>;
  total: number;
  priced: number;
  ready: boolean;
  ranked: boolean;
  loadingList: boolean;
  loadingQuotes: boolean;
  /** Yahoo asked the server to slow down. */
  limited: boolean;
  error?: string;
  stale: boolean;
  partial: boolean;
  fetchedAt: string | null;
  capsAvailable: boolean;
  missing: string[];
  /** Prices these symbols for the current period. Symbols already asked for are skipped. */
  request: (symbols: string[]) => void;
  retry: () => void;
}

const NOOP = () => {};

const IDLE: WideMarket = {
  companies: [],
  quoteOf: () => undefined,
  series: {},
  total: 0,
  priced: 0,
  ready: false,
  ranked: true,
  loadingList: false,
  loadingQuotes: false,
  limited: false,
  stale: false,
  partial: false,
  fetchedAt: null,
  capsAvailable: false,
  missing: [],
  request: NOOP,
  retry: NOOP,
};

/**
 * Loads the ranked company list, but prices only what the page asks for. `whole` asks for every company instead of the largest.
 * Nothing loads in the background: more companies are priced only after "Load more", a filter, or a search.
 */
export function useWideMarket(region: RegionId | null, period: PeriodId, whole: boolean): WideMarket {
  const workspace = useRefreshScope();
  const url = region && `/api/market/listings?region=${region}${whole ? "" : `&top=${FIRST_COMPANIES}`}`;
  const job = useRef<Job>(newJob(0, false));
  const retried = useRef<RegionId | null>(null);
  const [list, setList] = useState<ListingsResponse | null>(null);
  const [listTick, setListTick] = useState(0);
  const [quotes, setQuotes] = useState<Record<string, SlimQuote>>({});
  const [series, setSeries] = useState<Record<string, Observation[]>>({});
  const [missing, setMissing] = useState<string[]>([]);
  const [limited, setLimited] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  /** Starts a new pricing job. `clear` drops the old colours; a refresh keeps them until new ones arrive. */
  const restart = useCallback((fresh: boolean, clear: boolean) => {
    const old = job.current;
    old.done.splice(0).forEach((resolve) => resolve());
    job.current = newJob(old.gen + 1, fresh);
    setBusy(false);
    if (clear) {
      setQuotes({});
      setSeries({});
      setMissing([]);
      setLimited(false);
    }
  }, []);

  const apply = useCallback((current: Job, chunk: string[], body: ChunkResponse | null) => {
    current.chunks += 1;
    if (!body) {
      current.failed += 1;
      setMissing((prev) => [...prev, ...chunk]);
      return;
    }
    if (body.stale) current.stale = true;
    if (body.limited) setLimited(true);
    setQuotes((prev) => {
      const next = { ...prev };
      for (const quote of body.quotes) next[quote.symbol] = slim(quote);
      return next;
    });
    setSeries((prev) => {
      const next = { ...prev };
      for (const quote of body.quotes) next[quote.symbol] = quote.points;
      return next;
    });
    const missed = new Set(body.missing);
    setMissing((prev) => [...prev.filter((s) => !chunk.includes(s)), ...missed]);
  }, []);

  const pump = useCallback(() => {
    const current = job.current;
    while (current.active < WORKERS && current.queue.length > 0) {
      current.active += 1;
      void (async () => {
        while (current === job.current && current.queue.length > 0) {
          const chunk = current.queue.splice(0, CHUNK);
          const body = await loadChunk(chunk, period, current.fresh);
          if (current !== job.current) return;
          apply(current, chunk, body);
        }
        if (current !== job.current) return;
        current.active -= 1;
        if (current.active === 0) {
          setBusy(false);
          current.done.splice(0).forEach((resolve) => resolve());
        }
      })();
    }
    if (current.active > 0) setBusy(true);
  }, [period, apply]);

  const request = useCallback(
    (symbols: string[]) => {
      const current = job.current;
      const todo = symbols.filter((symbol) => symbol && !current.requested.has(symbol));
      if (todo.length === 0) return;
      for (const symbol of todo) current.requested.add(symbol);
      current.queue.push(...todo);
      pump();
    },
    [pump],
  );

  /** Resolves once every chunk asked for so far has an answer. */
  const settled = useCallback(() => {
    const current = job.current;
    if (current.active === 0 && current.queue.length === 0) return Promise.resolve();
    return new Promise<void>((resolve) => current.done.push(resolve));
  }, []);

  // The list: one cached download per region.
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const hit = readLocal<ListingsResponse>(url, LIST_TTL);
    setError(undefined);
    if (hit) {
      setList(hit);
      return;
    }
    setLoadingList(true);
    loadJson<ListingsResponse>(url, false, LIST_TTL)
      .then((data) => alive && setList(data))
      .catch((err: unknown) => alive && setError(err instanceof Error ? err.message : String(err)))
      .finally(() => alive && setLoadingList(false));
    return () => {
      alive = false;
    };
  }, [url, listTick]);

  // A slow exchange finishes loading on the server after the first answer. Ask once more for the whole list.
  const incomplete = list?.region === region && list?.partial === true;
  useEffect(() => {
    if (!url || !incomplete || retried.current === region) return;
    const timer = setTimeout(() => {
      retried.current = region;
      memory.delete(url);
      loadJson<ListingsResponse>(url, false, 0)
        .then((data) => setList((prev) => (prev?.region === data.region && !data.partial ? data : prev)))
        .catch(() => undefined);
    }, SECOND_TRY);
    return () => clearTimeout(timer);
  }, [url, region, incomplete]);

  // Prices belong to one region and period. Changing either starts over.
  useEffect(() => {
    restart(false, true);
    return () => {
      // Leaving the page must not apply this job's answers, and nobody may go on waiting for them.
      job.current.done.splice(0).forEach((resolve) => resolve());
      job.current = newJob(job.current.gen + 1, false);
    };
  }, [region, period, restart]);

  // When everything asked for is in, the header clock can move (initial load).
  useEffect(() => {
    if (busy || limited || !workspace || !list) return;
    const current = job.current;
    if (current.chunks > 0 && !list.stale && !current.stale && current.failed * 2 <= current.chunks) noteFresh(workspace, Date.now());
  }, [busy, limited, workspace, list]);

  // Refresh: reload the list and re-price exactly what is on screen. Nothing else.
  const refresh = useCallback(async () => {
    if (!url) return false;
    const before = job.current;
    let fresh: ListingsResponse;
    try {
      fresh = await loadJson<ListingsResponse>(url, true, LIST_TTL);
    } catch {
      return false;
    }
    // Another region or period was chosen meanwhile, and its own prices are already on the way.
    if (before !== job.current) return false;
    const onScreen = [...before.requested];
    restart(true, false);
    const current = job.current;
    setList(fresh);
    request(onScreen);
    await settled();
    if (current !== job.current) return false;
    return !fresh.stale && !current.stale && current.failed * 2 <= current.chunks;
  }, [url, restart, request, settled]);

  useEffect(() => {
    if (!region || !workspace) return;
    return registerRefresh(workspace, refresh);
  }, [region, workspace, refresh]);

  // A map left open prices itself anew every quarter of an hour, and a list that failed is asked for again.
  useEffect(() => {
    if (!region) return;
    let since = Date.now();
    return onWake((online) => {
      if (busy || loadingList) return;
      const waited = Date.now() - since;
      if (error ? online || waited > FAILED_PAUSE : waited > CHUNK_TTL) {
        since = Date.now();
        if (error) setListTick((n) => n + 1);
        else {
          const onScreen = [...job.current.requested];
          restart(false, false);
          request(onScreen);
        }
      }
    });
  }, [region, busy, loadingList, error, restart, request]);

  // A list from the previous region must not leak its tickers into this one.
  const current = list && list.region === region ? list : null;
  const companies = current?.companies ?? [];
  const quoteOf = useCallback((symbol: string) => quotes[symbol], [quotes]);

  if (!region) return IDLE;

  return {
    companies,
    quoteOf,
    series,
    total: current?.total ?? 0,
    priced: Object.keys(quotes).length,
    ready: current !== null,
    ranked: current?.ranked ?? true,
    loadingList: loadingList || (current === null && !error),
    loadingQuotes: busy,
    limited,
    error,
    stale: current?.stale ?? false,
    partial: current?.partial ?? false,
    fetchedAt: current?.fetchedAt ?? null,
    capsAvailable: companies.some((company) => company.feedCapUsd != null) || Object.values(quotes).some((quote) => quote.marketCapUsd != null),
    missing,
    request,
    retry: () => {
      if (url) memory.delete(url);
      setListTick((n) => n + 1);
    },
  };
}
