"use client";

import { Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SignedBars, type SignedBar } from "@/components/charts/ColumnChart";
import { HEATMAP_PAGE, HeatmapPager, useHeatmapLimit } from "@/components/charts/HeatmapPager";
import { useLogoImages } from "@/components/charts/logoImages";
import { Treemap, type TreemapGroup } from "@/components/charts/Treemap";
import { InfoTip } from "@/components/InfoTip";
import { Card, Change, Notice, Segmented, Skeleton, Spinner } from "@/components/ui";
import { groupReturn } from "@/lib/basket";
import { fmtDateTime, fmtPct, staleText } from "@/lib/format";
import { useApi, useViewState } from "@/lib/hooks";
import { useT } from "@/lib/settings";
import type { MarketItem, MarketResponse, PeriodId } from "@/lib/types";
import type { DictKey } from "@/shared/i18n";
import { logoSlug } from "@/workspaces/world-statistics/config/logos";
import type { SectionDef } from "../config/sections";
import { CompanyDrawer } from "./CompanyDrawer";
import { FIRST_COMPANIES, toMarketItem, useWideMarket } from "./useWideMarket";

/** Today, this week, a season, a cycle. Sixteen windows did not answer more questions than six. */
const WINDOWS: PeriodId[] = ["1d", "1w", "1m", "3m", "1y", "5y"];
const FOUND = 8;

/** Ticker without exchange suffix; numeric Asian codes (0700, 688256) read better as names. */
function tileLabel(item: MarketItem): string {
  const base = item.symbol.split(".")[0];
  return /^\d+$/.test(base) ? item.name.split(" (")[0] : base;
}

/** Which companies moved. It has its own window and never changes the index above it, however many companies are loaded. */
export function MarketSection({ section }: { section: SectionDef }) {
  const { region, period: asked, update, search } = useViewState("heatmap");
  const period = WINDOWS.includes(asked) ? asked : "3m";
  const { t, tp, lang } = useT();
  const [query, setQuery] = useState("");
  const selected = search.get("selected") ?? search.get("company");

  // AI is one request: a list of identified companies. Markets load the exchange files, then prices in small batches.
  const isAi = section.universe === "ai";
  const ai = useApi<MarketResponse>(isAi ? `/api/market?region=${region}&period=${period}` : null);
  const { limit, more } = useHeatmapLimit(`${section.universe}:${region}`);
  // Everything is needed only to search, to open a small company from a link, or for a very long map.
  const [whole, setWhole] = useState(false);
  const wide = useWideMarket(isAi ? null : region, period, whole || limit > FIRST_COMPANIES);
  const aiShown = ai.data ?? ai.previous;

  const { quoteOf, request } = wide;
  const series = useMemo(() => (isAi ? (aiShown?.series ?? {}) : wide.series), [isAi, aiShown, wide.series]);
  const missing = isAi ? (aiShown?.missing ?? []) : wide.missing;
  const fetchedAt = isAi ? aiShown?.fetchedAt : wide.fetchedAt;
  const stale = isAi ? !!aiShown?.stale : wide.stale;
  const ready = isAi ? !!aiShown : wide.ready;
  const loading = isAi ? ai.loading : wide.loadingList;
  const loadingQuotes = !isAi && wide.loadingQuotes;
  const error = isAi ? ai.error : wide.error;
  // While prices are still arriving, an empty cap is "not yet", not "unavailable".
  const capsOff = ready && !loadingQuotes && (isAi ? aiShown?.capsAvailable === false : !wide.capsAvailable);

  // Largest first. The exchange list already comes that way.
  const all = useMemo(() => (isAi ? [...(aiShown?.items ?? [])].sort((a, b) => (b.marketCapUsd ?? -1) - (a.marketCapUsd ?? -1)) : wide.companies), [isAi, aiShown, wide.companies]);
  const resolve = useCallback((row: (typeof all)[number]) => ("feedCapUsd" in row ? toMarketItem(row, quoteOf(row.symbol)) : row), [quoteOf]);
  // Counts and group results stay on the largest 60. The map alone grows when "Load more" is pressed.
  const headline = useMemo(() => all.slice(0, HEATMAP_PAGE).map(resolve), [all, resolve]);
  const items = useMemo(() => all.slice(0, limit).map(resolve), [all, limit, resolve]);

  const wanted = isAi ? "" : [...items.map((i) => i.symbol), selected ?? ""].filter(Boolean).join(",");
  useEffect(() => {
    if (wanted) request(wanted.split(","));
  }, [wanted, request]);

  const groupLabel = useCallback((g: string) => t((isAi ? `sub.${g}` : `sec.${g}`) as DictKey), [t, isAi]);
  const priced = headline.filter((i) => i.changePct !== null);
  const up = priced.filter((i) => i.changePct! > 0).length;
  // Companies listed mid-period are excluded: their return covers a shorter window.
  const ranked = priced.filter((i) => !i.partial).sort((a, b) => b.changePct! - a.changePct!);
  const progress = t("pricesProgress", { loaded: items.filter((i) => i.price !== null).length, total: items.length });

  const logos = useLogoImages(items.map((i) => i.symbol).filter((s) => logoSlug(s)));
  const groups: TreemapGroup[] = useMemo(() => {
    const byGroup = new Map<string, MarketItem[]>();
    // A company with no price yet is not drawn. A grey tile would look like a 0% move.
    for (const i of items) if (i.price !== null && (capsOff || (i.marketCapUsd ?? 0) > 0)) byGroup.set(i.group, [...(byGroup.get(i.group) ?? []), i]);
    return [...byGroup.entries()].map(([g, list]) => ({
      name: groupLabel(g),
      children: list.map((i) => ({ id: i.symbol, label: tileLabel(i), name: i.name, size: capsOff ? 1 : (i.marketCapUsd as number), capUsd: i.marketCapUsd, change: i.changePct, partial: i.partial, logo: logos[i.symbol] })),
    }));
  }, [items, groupLabel, logos, capsOff]);

  const groupBars: SignedBar[] = useMemo(() => {
    const byGroup = new Map<string, MarketItem[]>();
    for (const i of headline) byGroup.set(i.group, [...(byGroup.get(i.group) ?? []), i]);
    return [...byGroup.entries()]
      // Companies without a known sector are not a sector.
      .filter(([g]) => g !== "other")
      .flatMap(([g, list]) => {
        const value = groupReturn(list);
        return value === null ? [] : [{ id: g, label: groupLabel(g), value, text: fmtPct(value, lang), detail: `${list.length} ${t("companies").toLowerCase()}` }];
      });
  }, [headline, groupLabel, t, lang]);

  const q = query.trim().toLowerCase();
  const found = q ? all.filter((i) => i.name.toLowerCase().includes(q) || i.symbol.toLowerCase().includes(q)).slice(0, FOUND) : [];
  const selectedRow = selected ? all.find((i) => i.symbol === selected) : undefined;
  const selectedItem = selectedRow && resolve(selectedRow);
  const lost = !!selected && ready && !selectedRow;
  useEffect(() => {
    if (lost) setWhole(true);
  }, [lost]);
  const select = (symbol: string | undefined) => {
    setQuery("");
    update({ selected: symbol, company: undefined });
  };
  const retry = isAi ? ai.retry : wide.retry;
  const nothing = ready && !loading && all.length === 0;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-3 pt-3 sm:px-4">
        <h2 className="flex items-center gap-1 text-[15px] font-semibold sm:text-base">{t("view.heatmap")}<InfoTip><p>{t(capsOff ? "sizeEqual" : "sizeColor")}</p></InfoTip></h2>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <Segmented size="sm" label={t("period")} value={period} onChange={(p) => update({ period: p })} options={WINDOWS.map((id) => ({ id, label: tp(id) }))} />
          <div className="relative w-56 max-w-full max-sm:w-full">
            <label className="flex min-h-8 items-center gap-2 rounded-lg border border-border bg-bg px-2.5 text-muted focus-within:border-accent pointer-coarse:min-h-10">
              <Search size={14} aria-hidden />
              <span className="sr-only">{t("searchCompanies")}</span>
              <input type="search" value={query} onFocus={() => setWhole(true)} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && found[0] && select(found[0].symbol)} placeholder={t("searchCompanies")} className="w-full bg-transparent text-[13px] text-text outline-none placeholder:text-faint pointer-coarse:text-base" />
            </label>
            {q && (
              <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-border bg-panel">
                {found.length === 0 && <li className="px-3 py-2 text-[13px] text-muted">{t(loading ? "loading" : "gi.compare.nothing")}</li>}
                {found.map((i) => (
                  <li key={i.symbol}>
                    <button type="button" onClick={() => select(i.symbol)} className="flex min-h-10 w-full items-center justify-between gap-3 px-3 text-left text-[13px] hover:bg-panel-2">
                      <span className="truncate">{i.name}</span>
                      <span className="shrink-0 text-xs text-faint">{i.symbol}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3 p-3 sm:px-4">
        {!isAi && wide.partial && <Notice tone="warn">{t("listingsPartial")}</Notice>}
        {!isAi && wide.limited && <Notice tone="warn">{t("priceLimited")}</Notice>}
        {!isAi && wide.ready && !wide.ranked && <Notice tone="warn">{t("rankUnavailable")}</Notice>}
        {stale && <Notice tone="warn">{staleText(t, lang, isAi ? ai.data?.fetchedAt : wide.fetchedAt)}</Notice>}
        {error && !ready && <Notice tone="error">{t("error")} <button type="button" className="underline" onClick={retry}>{t("retry")}</button></Notice>}
        {nothing && <Notice>{t(isAi && missing.length > 0 ? "noTrades" : isAi ? "noAiCompanies" : "emptyMarket")}</Notice>}

        {!nothing && !(error && !ready) && (
          <>
            <div className="flex min-h-5 flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
              {ranked.length > 0 && !loadingQuotes ? (
                <>
                  <span>{t("upDown")}: <span className="font-medium tabular-nums text-up">{up}</span> / <span className="font-medium tabular-nums text-down">{priced.length - up}</span></span>
                  <span>{t("topGainers")}: <span className="text-text">{ranked[0].name}</span> <Change value={ranked[0].changePct}>{fmtPct(ranked[0].changePct, lang)}</Change></span>
                  <span>{t("topLosers")}: <span className="text-text">{ranked.at(-1)!.name}</span> <Change value={ranked.at(-1)!.changePct}>{fmtPct(ranked.at(-1)!.changePct, lang)}</Change></span>
                </>
              ) : <Skeleton className="h-5 w-64 max-w-full" />}
            </div>
            <div className="grid gap-x-6 gap-y-4 2xl:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="-mx-1 sm:mx-0">
                {!ready || (groups.length === 0 && loadingQuotes) ? (
                  <div className="relative h-[min(60vh,560px)] min-h-72">
                    <Skeleton className="h-full w-full" />
                    <div className="absolute inset-0 grid place-items-center"><Spinner label={ready ? progress : t("loading")} /></div>
                  </div>
                ) : (
                  <Treemap groups={groups} period={period} height={560} onSelect={select} />
                )}
              </div>
              <div className="max-w-3xl">
                <h3 className="mb-2.5 text-[13px] font-medium">{t(isAi ? "bySubsector" : "bySector")}, {tp(period)}</h3>
                {groupBars.length > 0 ? <SignedBars label={t(isAi ? "bySubsector" : "bySector")} items={groupBars} /> : <Skeleton className="h-56 w-full" />}
              </div>
            </div>
          </>
        )}
      </div>
      {ready && <HeatmapPager shown={items.length} total={isAi ? all.length : wide.total} onMore={more} />}
      {ready && !nothing && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 px-3 pb-3 text-xs text-muted sm:px-4">
          <span>Yahoo Finance{fetchedAt && `, ${fmtDateTime(fetchedAt, lang)}`}</span>
          {items.some((i) => i.partial) && <span>* {t("partialPeriod")}</span>}
          {missing.length > 0 && !loadingQuotes && <span className="text-warn">{missing.length > 8 ? t("noPeriodReturn", { n: missing.length }) : t("missingSymbols", { list: missing.join(", ") })}</span>}
        </p>
      )}
      {selectedItem && <CompanyDrawer item={selectedItem} points={series[selectedItem.symbol] ?? []} period={period} onClose={() => select(undefined)} />}
    </Card>
  );
}
