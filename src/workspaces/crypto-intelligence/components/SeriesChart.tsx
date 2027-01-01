"use client";

import { useCallback, useMemo, useState } from "react";
import { EChart } from "@/components/charts/EChart";
import { areaUnder, chartPalette, escapeHtml, pointerLine, seriesColors, tooltipBase, tooltipRow } from "@/components/charts/theme";
import { timeTicks } from "@/components/charts/timeTicks";
import { axisFormatter, fmtDate, fmtNumber, fmtTick, fmtUsd } from "@/lib/format";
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
  /** The newest values in the legend. Off where the page already gives a figure for the whole period. */
  values?: boolean;
}

/** Line or bar chart on a time axis. Nulls break the line instead of being filled in. */
export function SeriesChart({ series: all, height = 360, hero, log = false, baseline, guides, min, max, unit = "", digits = 2, usd = false, values: latest = true }: Props) {
  const { theme } = useSettings();
  const { t, lang } = useT();
  const [hidden, setHidden] = useState<string[]>([]);
  // The last line cannot be switched off.
  const toggle = (name: string) => setHidden((was) => (was.includes(name) ? was.filter((n) => n !== name) : was.length < all.length - 1 ? [...was, name] : was));
  const series = useMemo(() => all.filter((s) => !hidden.includes(s.name)), [all, hidden]);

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
      grid: { left: 8, right: 16, top: 16, bottom: 12, containLabel: true },
      tooltip: {
        trigger: "axis" as const,
        ...tooltipBase(theme),
        axisPointer: pointerLine(theme),
        formatter: (params: { seriesName: string; color: string; value: [string, number | null] }[]) => {
          const at = params[0]?.value[0];
          if (!at) return "";
          return `<div style="opacity:.75">${escapeHtml(fmtDate(at, "D", lang))}</div>${params.map((x) => tooltipRow(x.color, x.seriesName, x.value[1] == null ? "—" : formatValue(x.value[1]))).join("")}`;
        },
      },
      xAxis: {
        type: "time" as const,
        axisLine: { lineStyle: { color: p.axis } },
        axisTick: { show: false },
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
        symbol: "circle",
        symbolSize: 6,
        barMaxWidth: 8,
        emphasis: { scale: 1.6 },
        lineStyle: { width: s.width ?? 2, type: s.dashed ? "dashed" : "solid", color: s.color, cap: "round", join: "round" },
        areaStyle: all.length === 1 && s.kind !== "bar" && s.color ? { origin: "start", color: areaUnder(s.color) } : undefined,
        itemStyle: s.color && !s.signed ? { color: s.color } : undefined,
        data: s.points.map(([t, v]) => (s.signed && v != null ? { value: [t, v], itemStyle: { color: v >= 0 ? p.up : p.down } } : [t, v])),
        markLine:
          i === 0 && lines.length
            ? { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: p.axis, type: "dashed" }, data: lines.map((y) => ({ yAxis: y })) }
            : undefined,
      })),
    };
  }, [series, all.length, intraday, log, baseline, guides, min, max, unit, digits, usd, theme, lang]);

  const ticks = useCallback((from: number, to: number, max: number) => timeTicks(from, to, max, intraday), [intraday]);

  return (
    <div className={all.length > 1 ? "with-legend" : undefined}>
      {all.length > 1 && (
        <ul className="mb-2 flex gap-x-1 gap-y-0.5 max-sm:overflow-x-auto max-sm:whitespace-nowrap max-sm:[scrollbar-width:none] sm:flex-wrap" aria-label={t("legend")}>
          {all.map((s) => {
            const on = !hidden.includes(s.name);
            const last = s.points.findLast(([, v]) => v != null)?.[1];
            return (
              <li key={s.name} className="shrink-0">
                <button type="button" onClick={() => toggle(s.name)} aria-pressed={on} className={`flex min-h-7 items-center gap-1.5 rounded-md px-1.5 text-left text-xs transition-colors duration-150 hover:bg-panel-2 ${on ? "text-text" : "text-faint"}`}>
                  <span aria-hidden className="h-0 w-3.5 shrink-0 border-t-[3px]" style={{ borderColor: on ? s.color : "var(--border)", borderStyle: s.dashed ? "dashed" : "solid" }} />
                  <span>{s.name}</span>
                  {latest && last != null && <span className="tabular-nums text-muted">{usd ? fmtUsd(last, lang) : `${fmtNumber(last, digits, lang)}${unit}`}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <EChart option={option} ticks={ticks} height={height} hero={hero} label={all.map((s) => s.name).join(", ")} />
    </div>
  );
}
