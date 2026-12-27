"use client";

import { useMemo } from "react";
import { chartPalette } from "@/components/charts/theme";
import { DataGate } from "@/components/DataGate";
import { useChartCode } from "@/components/charts/load";
import { Card, CardHeader, Change, Emoji } from "@/components/ui";
import { fmtPct } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { useSettings, useT } from "@/lib/settings";
import type { DictKey } from "@/shared/i18n";
import { assetById, type AssetId } from "../config/assets";
import { fmtPx } from "../domain/format";
import { recentCross, rsi, sma, trendAt, type Trend } from "../domain/math";
import { TREND_PERIODS } from "../domain/periods";
import type { AssetMarket, MarketResponse } from "../domain/types";
import { AssetMark, Notes, PeriodBar, useAssetColor } from "./bits";
import { SeriesChart } from "./SeriesChart";
import { useCryptoView } from "./useCryptoView";

const TONE: Record<Trend, { emoji: string; className: string }> = {
  up: { emoji: "📈", className: "text-up" },
  down: { emoji: "📉", className: "text-down" },
  mixed: { emoji: "↔️", className: "text-warn" },
  short: { emoji: "❔", className: "text-muted" },
};

/** Everything here is calculated from daily closes, whatever window is shown. */
function read(asset: AssetMarket) {
  const values = asset.price.map(([, v]) => v);
  const ma50 = sma(values, 50);
  const ma200 = sma(values, 200);
  const strength = rsi(values);
  const price = values.at(-1) ?? null;
  const slow = ma200.at(-1) ?? null;
  return {
    asset,
    ma50,
    ma200,
    price,
    gap: price !== null && slow !== null ? (price / slow - 1) * 100 : null,
    rsi: strength.at(-1) ?? null,
    trend: price === null ? ("short" as Trend) : trendAt(price, ma50.at(-1) ?? null, slow),
    cross: recentCross(ma50, ma200),
  };
}

export function TrendSection() {
  useChartCode();
  const { period, coin, update } = useCryptoView(TREND_PERIODS, "1y");
  const market = useApi<MarketResponse>(`/api/crypto/market?period=${period}&pad=200`);
  return (
    <DataGate state={market}>{(data) => <Body data={data} coin={coin} onCoin={(id) => update({ coin: id })} bar={<PeriodBar periods={TREND_PERIODS} value={period} onChange={(next) => update({ period: next })} />} />}</DataGate>
  );
}

function Body({ data, coin, onCoin, bar }: { data: MarketResponse; coin: AssetId; onCoin: (id: AssetId) => void; bar: React.ReactNode }) {
  const { t, lang } = useT();
  const { theme } = useSettings();
  const colorOf = useAssetColor();
  const rows = useMemo(() => data.assets.map(read), [data.assets]);
  const row = rows.find((r) => r.asset.id === coin) ?? rows[0];
  const ink = chartPalette(theme);
  const zip = (values: (number | null)[]) => row.asset.price.flatMap(([d], i): [string, number | null][] => (d >= data.windowStart && values[i] !== null ? [[d, values[i]]] : []));
  const heat = row.rsi === null ? null : row.rsi >= 70 ? "hot" : row.rsi <= 30 ? "cold" : "normal";

  return (
    <>
      <Notes notes={data.notices} />
      <ul className="grid grid-cols-3 gap-2 sm:gap-3">
        {rows.map((r) => {
          const active = r === row;
          const { className } = TONE[r.trend];
          return (
            <li key={r.asset.id}>
              <button type="button" onClick={() => onCoin(r.asset.id)} aria-pressed={active} className={`flex h-full w-full items-center gap-2.5 rounded-2xl border p-2 text-left max-sm:flex-col max-sm:gap-1 max-sm:text-center sm:px-3 transition-colors ${active ? "border-[var(--tone)] bg-[color-mix(in_srgb,var(--tone)_9%,var(--panel))]" : "border-border bg-panel hover:border-[color-mix(in_srgb,var(--tone)_50%,var(--border))]"}`}>
                <AssetMark id={r.asset.id} size={26} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{assetById(r.asset.id).name}</span>
                  <span className={`block text-xs font-medium sm:text-[13px] ${className}`}>{t(`crypto.trend.${r.trend}` as DictKey)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Card>
        <CardHeader title={<span><Emoji>{TONE[row.trend].emoji}</Emoji>{assetById(row.asset.id).name}: {t(`crypto.trend.${row.trend}` as DictKey).toLowerCase()}</span>} info={t(`crypto.trend.say.${row.trend}` as DictKey)} right={bar} />
        <div className="space-y-3 p-3 sm:px-4">
          {row.cross && <p className="copy max-w-3xl text-[13px]">{t(row.cross === "golden" ? "crypto.trend.golden" : "crypto.trend.death")}</p>}
          <p className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[13px]">
            <span className="text-2xl font-semibold tabular-nums">{fmtPx(row.price, lang)}</span>
            <span><span className="text-lg font-semibold"><Change value={row.gap}>{fmtPct(row.gap, lang)}</Change></span> <span className="text-muted">{t("crypto.trend.gap")}</span></span>
            {heat && heat !== "normal" && <span><span className="font-semibold">{t(`crypto.trend.${heat}`)}.</span> <span className="text-muted">{t(`crypto.trend.${heat}Hint`)}</span></span>}
          </p>
          <SeriesChart
            hero
            series={[
              { name: assetById(row.asset.id).name, color: colorOf(row.asset.id), points: zip(row.asset.price.map(([, v]) => v)) },
              { name: t("crypto.trend.ma", { n: 50 }), color: ink.text, width: 1.5, points: zip(row.ma50) },
              { name: t("crypto.trend.ma", { n: 200 }), color: ink.muted, width: 1.5, dashed: true, points: zip(row.ma200) },
            ]}
          />
        </div>
      </Card>
    </>
  );
}
