"use client";

import { LineChart } from "@/components/charts/LineChart";
import { DataGate } from "@/components/DataGate";
import { useChartCode } from "@/components/charts/load";
import { Gauge } from "@/components/Gauge";
import { Card, CardHeader, Emoji, Notice, Skeleton } from "@/components/ui";
import { fmtPct, fmtUsd } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { sliceToPeriod } from "@/lib/periods";
import { useT } from "@/lib/settings";
import type { Observation, PeriodId, SeriesBatchResponse } from "@/lib/types";
import { Fact, Facts } from "@/components/Facts";
import { assetById } from "../config/assets";
import { fearBand } from "../domain/copy";
import { MOOD_PERIODS, type CryptoPeriodId } from "../domain/periods";
import type { FundingRow, SentimentResponse } from "../domain/types";
import { AssetMark, PeriodBar, useAssetColor } from "./bits";
import { SeriesChart } from "./SeriesChart";
import { useCryptoView } from "./useCryptoView";

export function MoodSection() {
  useChartCode();
  const { period, update } = useCryptoView(MOOD_PERIODS, "1y");
  const state = useApi<SentimentResponse>(`/api/crypto/sentiment?period=${period}`);
  const shown = state.data ?? state.previous;
  const bar = <PeriodBar periods={MOOD_PERIODS} value={period} onChange={(next) => update({ period: next })} />;
  return (
    <>
      <DataGate state={state} skeleton={<><Skeleton className="card-hero w-full rounded-2xl" /><Skeleton className="mt-3 h-44 w-full rounded-2xl sm:mt-4 sm:h-[4.95rem]" /></>}>{(data) => <Fear data={data} bar={bar} />}</DataGate>
      {shown && <Funding rows={shown.funding} />}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown && <Swings data={shown} />}
        <Money period={period} />
      </div>
    </>
  );
}

/** The last reading at least `days` before the newest one. */
function before(history: Observation[], days: number): number | null {
  const newest = history.at(-1);
  if (!newest) return null;
  const limit = new Date(Date.parse(newest[0]) - days * 86_400_000).toISOString().slice(0, 10);
  return history.findLast(([d]) => d <= limit)?.[1] ?? null;
}

function Fear({ data, bar }: { data: SentimentResponse; bar: React.ReactNode }) {
  const { t, tl } = useT();
  const fear = data.fearGreed;
  if (!fear) return <Notice tone="warn">{t("crypto.mood.none")}</Notice>;
  const week = before(fear.history, 7);
  const month = before(fear.history, 30);
  return (
    <Card className="appear">
      <CardHeader title={<><Emoji>😱</Emoji>{t("crypto.mood.fear")}</>} info={t("crypto.mood.fearSub")} right={bar} />
      <div className="space-y-3 p-3 sm:px-4">
        <div className="flex items-center gap-4">
          <Gauge score={fear.value} size={92} />
          <div>
            <p className="flex items-baseline gap-2"><span className="text-2xl font-semibold tabular-nums">{Math.round(fear.value)}</span><span className="text-[15px] font-semibold">{tl(fearBand(fear.value))}</span></p>
            <p className="text-[13px] text-muted">
              {[week !== null && `${t("crypto.mood.week")}: ${Math.round(week)}`, month !== null && `${t("crypto.mood.month")}: ${Math.round(month)}`].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        {fear.history.length > 1 && <LineChart hero tone="jobs" label={t("crypto.mood.fear")} series={[{ name: t("crypto.mood.fear"), unit: "0–100", frequency: "D", points: fear.history }]} baseline={50} />}
      </div>
    </Card>
  );
}

/** The yearly figure of the server as the move of one ordinary day, which people can picture. */
const daily = (annualized: number) => annualized / Math.sqrt(365);

function Swings({ data }: { data: SentimentResponse }) {
  const { t, lang } = useT();
  const colorOf = useAssetColor();
  return (
    <Card className="md:max-xl:col-span-2">
      <CardHeader title={<><Emoji>🎢</Emoji>{t("crypto.mood.swings")}</>} info={t("crypto.mood.swingsSub")} />
      <div className="space-y-3 p-3 sm:px-4">
        <Facts>{data.volatility.map((row) => <Fact key={row.id} label={assetById(row.id).name} value={row.annualized == null ? "—" : `± ${fmtPct(daily(row.annualized), lang, false)}`} />)}</Facts>
        {data.volatility.some((row) => row.rolling.length > 1) && <SeriesChart unit="%" height={240} series={data.volatility.map((row) => ({ name: assetById(row.id).name, color: colorOf(row.id), points: row.rolling.map(([d, v]): Observation => [d, daily(v)]) }))} />}
      </div>
    </Card>
  );
}

/** 0.01% every eight hours is the exchange's own resting rate. */
const bias = (rate: number) => (rate > 0.0002 ? "long" : rate < 0 ? "short" : "even");

const SIDE = { long: "🟢", short: "🔴", even: "⚪" } as const;

/** Which way traders of futures lean, read from the fee they pay each other. */
function Funding({ rows }: { rows: FundingRow[] }) {
  const { t } = useT();
  return (
    <Card>
      <CardHeader title={<><Emoji>🎰</Emoji>{t("crypto.mood.bets")}</>} info={t("crypto.mood.betsSub")} />
      <ul className="mt-2 divide-y divide-border border-t border-border sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {rows.map((row) => {
          const side = row.rate === null ? null : bias(row.rate);
          return (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-4 px-3 py-2.5 text-[13px] sm:px-4">
              <p className="flex items-center gap-2.5"><AssetMark id={row.id} size={24} />{assetById(row.id).name}</p>
              <p className="font-semibold">{side ? <><Emoji>{SIDE[side]}</Emoji>{t(`crypto.mood.${side}`)}</> : t("noData")}</p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const MONEY = [
  { id: "crypto.stablecoins", emoji: "💧", title: "crypto.money.stable", hint: "crypto.money.stableSub" },
  { id: "crypto.tvl", emoji: "🏗️", title: "crypto.money.tvl", hint: "crypto.money.tvlSub" },
] as const;

/** Dollars waiting inside crypto, and dollars at work in it. */
function Money({ period }: { period: CryptoPeriodId }) {
  const { t, ts, lang } = useT();
  const { data, error, retry } = useApi<SeriesBatchResponse>(`/api/series?ids=${MONEY.map((c) => c.id).join(",")}`);
  return (
    <>
      {MONEY.map((card) => {
        const series = data?.series[card.id];
        const points = series ? sliceToPeriod(series.observations, period as PeriodId, "D") : [];
        return (
          <Card key={card.id}>
            <CardHeader title={<><Emoji>{card.emoji}</Emoji>{t(card.title)}</>} info={t(card.hint)} right={points.length > 0 && series && <span className="text-lg font-semibold tabular-nums">{fmtUsd(points.at(-1)![1] * 1e9, lang)}</span>} />
            <div className="p-3 sm:px-4">
              {points.length > 1 && series ? (
                <>
                  <LineChart height={260} tone="crypto" label={t(card.title)} series={[{ name: t(card.title), unit: ts(series.unit), frequency: "D", points }]} />
                  <p className="mt-2 text-xs text-muted"><a href={series.source.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">{series.source.name}</a></p>
                </>
              ) : error || series ? (
                <Notice tone="error">{t("error")} <button type="button" className="underline" onClick={retry}>{t("retry")}</button></Notice>
              ) : (
                <Skeleton className="h-[17rem] w-full" />
              )}
            </div>
          </Card>
        );
      })}
    </>
  );
}
