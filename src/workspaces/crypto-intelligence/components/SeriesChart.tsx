"use client";

import { useCallback, useMemo } from "react";
import { EChart } from "@/components/charts/EChart";
import { chartPalette, seriesColors, tooltipBase } from "@/components/charts/theme";
import { timeTicks } from "@/components/charts/timeTicks";
import { axisFormatter, fmtNumber, fmtTick, fmtUsd } from "@/lib/format";
import { useSettings, useT } from "@/lib/settings";

export interface ChartSeries {
  name: string;
  color?: string;
  points: [string, number | null][];
  kind?: "line" | "bar";
  dashed?: boolean;
  width?: number;
  signed?: boolean;
}

interface Props {
  series: ChartSeries[];
  height?: number;
  /** The main chart of a page, see .chart-hero. */
  hero?: boolean;
  log?: boolean;
  baseline?: number;
  guides?: number[];
  min?: number;
  max?: number;
  unit?: string;
  digits?: number;
  /** Dollar amounts, shortened: a market cap is not a 13-digit number. */
  usd?: boolean;
}

/** Line or bar chart on a time axis. Nulls break the line instead of being filled in. */
export function SeriesChart({ series, height = 360, hero, log = false, baseline, guides, min, max, unit = "", digits = 2, usd = false }: Props) {
  const { theme } = useSettings();
  const { lang } = useT();

  const intraday = series.some((s) => s.points.some((pt) => String(pt[0]).includes("T")));

  const option = useMemo(() => {
    const p = chartPalette(theme);
    const formatValue = (v: number) => (usd ? fmtUsd(v, lang) : `${fmtNumber(v, digits, lang)}${unit}`);
    const values = series.flatMap((s) => s.points.flatMap(([, v]) => (v == null ? [] : [v])));
    const tick = axisFormatter(min ?? values.reduce((a, b) => Math.min(a, b), Infinity), max ?? values.reduce((a, b) => Math.max(a, b), -Infinity), lang);
    const lines = [...(guides ?? []), ...(baseline !== undefined ? [baseline] : [])];
    return {
      animation: false,
      useUTC: !intraday,
      color: seriesColors(theme),
      textStyle: { color: p.text, fontFamily: "inherit" },
      grid: { left: 8, right: 16, top: series.length > 1 ? 36 : 16, bottom: 12, containLabel: true },
      legend: series.length > 1 ? { top: 0, left: 0, type: "scroll" as const, textStyle: { color: p.muted, fontSize: 12 }, icon: "roundRect", itemWidth: 10, itemHeight: 4 } : undefined,
      tooltip: {
        trigger: "axis" as const,
        ...tooltipBase(theme),
        valueFormatter: (v: number | null) => (v == null || Number.isNaN(v) ? "—" : formatValue(v)),
      },
      xAxis: {
        type: "time" as const,
        axisLine: { lineStyle: { color: p.axis } },
        axisLabel: {
          color: p.muted,
          hideOverlap: true,
          fontSize: 11,
          formatter: (v: number) => fmtTick(v, intraday, lang),
        },
        splitLine: { show: false },
      },
      yAxis: {
        type: log ? ("log" as const) : ("value" as const),
        min,
        max,
        scale: min == null && max == null,
        axisLabel: { color: p.muted, fontSize: 11, hideOverlap: true, formatter: usd ? (v: number) => `$${tick(v)}` : tick },
        splitLine: { lineStyle: { color: p.grid } },
      },
      dataZoom: [
        // Pinch on a phone, ctrl + wheel on a desktop. A plain scroll keeps moving the page.
        { type: "inside" as const, throttle: 50, zoomOnMouseWheel: "ctrl" as const, moveOnMouseWheel: false, preventDefaultMouseMove: false },
      ],
      series: series.map((s, i) => ({
        name: s.name,
        type: s.kind ?? "line",
        connectNulls: false,
        showSymbol: false,
        barMaxWidth: 8,
        lineStyle: { width: s.width ?? 2, type: s.dashed ? "dashed" : "solid", color: s.color },
        itemStyle: s.color && !s.signed ? { color: s.color } : undefined,
        data: s.points.map(([t, v]) => (s.signed && v != null ? { value: [t, v], itemStyle: { color: v >= 0 ? p.up : p.down } } : [t, v])),
        markLine:
          i === 0 && lines.length
            ? { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: p.axis, type: "dashed" }, data: lines.map((y) => ({ yAxis: y })) }
            : undefined,
      })),
    };
  }, [series, intraday, log, baseline, guides, min, max, unit, digits, usd, theme, lang]);

  const ticks = useCallback((from: number, to: number, max: number) => timeTicks(from, to, max, intraday), [intraday]);

  return <EChart option={option} ticks={ticks} height={height} hero={hero} label={series.map((s) => s.name).join(", ")} />;
}
