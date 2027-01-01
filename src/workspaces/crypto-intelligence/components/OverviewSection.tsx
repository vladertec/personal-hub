"use client";

import { useMemo } from "react";
import { Sparkline } from "@/components/charts/Sparkline";
import { DataGate } from "@/components/DataGate";
import { inkVar } from "@/components/charts/inks";
import { inkColor, seriesColors } from "@/components/charts/theme";
import { Card, CardHeader, Change, Notice, Skeleton } from "@/components/ui";
import { fmtDate, fmtPct, fmtUsd } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { useSettings, useT } from "@/lib/settings";
import type { Observation } from "@/lib/types";
import { ASSETS } from "../config/assets";
import { fmtPx } from "../domain/format";
import { windowReturn } from "../domain/math";
import { CRYPTO_PERIODS, type CryptoPeriodId } from "../domain/periods";
import { inWindow } from "../domain/series";
import type { GlobalResponse, MarketResponse, OverviewResponse } from "../domain/types";
import { AssetMark, Notes, PeriodBar, useAssetColor, usePeriodLabel } from "./bits";
import { SeriesChart } from "./SeriesChart";
import { useCryptoView } from "./useCryptoView";

/** The whole market first, with its three largest coins beside it. */
export function OverviewSection() {
  const { period, update } = useCryptoView(CRYPTO_PERIODS, "3m");
  const market = useApi<GlobalResponse>(`/api/crypto/global?period=${period}`);
  return (
    <>
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_18.5rem] 3xl:grid-cols-[minmax(0,1fr)_23rem]">
        <DataGate state={market} skeleton={<Skeleton className="card-hero w-full rounded-2xl" />}>
          {(data) => <WholeMarket data={data} period={period} bar={<PeriodBar periods={CRYPTO_PERIODS} value={period} onChange={(next) => update({ period: next })} />} />}
        </DataGate>
        <Coins period={period} />
      </div>
      {(market.data ?? market.previous) && <Shares data={(market.data ?? market.previous)!} />}
    </>
  );
}

const last = (points: Observation[]) => points.at(-1)?.[1] ?? null;

function WholeMarket({ data, period, bar }: { data: GlobalResponse; period: CryptoPeriodId; bar: React.ReactNode }) {
  const { t, lang } = useT();
  const { theme } = useSettings();
  const label = usePeriodLabel();
  const change = windowReturn(data.marketCap);
  const line = useMemo(() => [{ name: t("marketCap"), color: seriesColors(theme)[0], points: data.marketCap }], [t, theme, data.marketCap]);
  return (
    <Card className="appear flex min-w-0 flex-col">
      <CardHeader title={t("crypto.whole")} info={t("crypto.wholeSub")} right={bar} />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        <Notes notes={data.notices} />
        <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-2xl font-semibold tabular-nums">{fmtUsd(last(data.marketCap), lang)}</span>
          <span className="text-lg font-semibold"><Change value={change}>{fmtPct(change, lang)}</Change> <span className="text-[13px] font-normal text-muted">{label(period)}</span></span>
          {period !== "1d" && <span className="text-[13px]"><Change value={data.change24h}>{fmtPct(data.change24h, lang)}</Change> <span className="text-muted">{label("1d")}</span></span>}
        </p>
        <SeriesChart usd hero series={line} />
        <p className="mt-auto text-xs text-faint">CoinMarketCap, CoinGecko, Binance</p>
      </div>
    </Card>
  );
}

function Shares({ data }: { data: GlobalResponse }) {
  const { t } = useT();
  const colorOf = useAssetColor();
  const lines = useMemo(
    () => [
      { name: "Bitcoin", color: colorOf("btc"), points: data.btcDominance },
      { name: "Ethereum", color: colorOf("eth"), points: data.ethDominance },
      { name: t("crypto.rest"), color: inkColor("neutral"), points: data.restDominance },
    ],
    [t, colorOf, data.btcDominance, data.ethDominance, data.restDominance],
  );
  return (
    <Card>
      <CardHeader title={t("crypto.shares")} info={t("crypto.btcShareHint")} />
      <div className="p-3 sm:px-4">
        <SeriesChart
          height={260}
          min={0}
          max={100}
          unit="%"
          series={lines}
        />
      </div>
    </Card>
  );
}

const COLUMN = "grid gap-3 md:grid-cols-3 xl:grid-cols-1 xl:grid-rows-3";

function Coins({ period }: { period: CryptoPeriodId }) {
  const { t, lang } = useT();
  const label = usePeriodLabel();
  const spot = useApi<OverviewResponse>("/api/crypto/overview");
  const market = useApi<MarketResponse>(`/api/crypto/market?period=${period}`);
  const series = market.data ?? market.previous;
  return (
    <DataGate state={spot} skeleton={<div className={`${COLUMN} h-full`}>{ASSETS.map((a) => <Skeleton key={a.id} className="h-32 w-full rounded-2xl xl:h-full" />)}</div>}>
      {(data) => (
        <div className="appear flex flex-col gap-3">
          <Notes notes={data.notices} />
          {market.error && !series && <Notice tone="warn">{t("error")}</Notice>}
          <ul className={`${COLUMN} flex-1`}>
            {data.assets.map((quote) => {
              const asset = ASSETS.find((item) => item.id === quote.id)!;
              const row = series?.assets.find((item) => item.id === quote.id);
              const points = row && series ? inWindow(row.price, series.windowStart) : [];
              const change = windowReturn(points);
              return (
                <li key={quote.id} style={{ "--tone": inkVar(asset.ink) } as React.CSSProperties} className="tone-card grid grid-cols-[minmax(0,1fr)_7rem] items-end gap-x-4 gap-y-2 rounded-2xl border border-border bg-panel p-3 xl:grid-cols-1 xl:grid-rows-[auto_minmax(0,1fr)_auto]">
                  <div className="col-span-full flex items-center gap-2">
                    <AssetMark id={quote.id} size={24} />
                    <h2 className="flex-1 text-sm font-semibold">{asset.name}</h2>
                    <span className="text-[13px]"><Change value={change}>{fmtPct(change, lang)}</Change> <span className="text-muted">{label(period)}</span></span>
                  </div>
                  <p className="flex flex-col xl:flex-row xl:items-baseline xl:justify-between xl:gap-3">
                    <span className="text-xl font-semibold tabular-nums leading-tight">{fmtPx(quote.price, lang)}</span>
                    {quote.athDistancePct !== null && <span className="text-xs text-muted" title={quote.athDate ? fmtDate(quote.athDate.slice(0, 10), "D", lang) : undefined}>{t("crypto.fromAth", { n: fmtPct(quote.athDistancePct, lang) })}</span>}
                  </p>
                  <span className="self-center xl:row-start-2"><Sparkline points={points} height={44} /></span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </DataGate>
  );
}
