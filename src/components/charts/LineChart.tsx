"use client";

import { useCallback, useMemo, useState } from "react";
import { axisFormatter, fmtDate, fmtPct, fmtReading, fmtTick } from "@/lib/format";
import { toneVar, type Tone } from "@/components/tones";
import { useSettings, useT } from "@/lib/settings";
import type { Frequency, Observation } from "@/lib/types";
import { EChart } from "./EChart";
import { withGaps } from "@/lib/observations";
import { FINEST_STEP, timeTicks } from "./timeTicks";
import { INKS, inkVar, type Ink, type LineInk } from "./inks";
import { areaUnder, chartPalette, escapeHtml, inkColor, pointerLine, seriesColors, toneColor, tooltipBase, tooltipRow } from "./theme";

export interface LineSeries {
  name: string;
  points: Observation[];
  unit: string;
  frequency: Frequency;
  /** Dashed is reserved for projections and calculated guides, never for a second category. */
  dashed?: boolean;
  /** The colour this line has on every chart, see inks.ts. */
  ink?: LineInk;
}

export interface ChartMark {
  date: string;
  value: number;
  label: string;
  kind: "high" | "low";
}

interface Props {
  series: LineSeries[];
  /** Rebase each series to 100 at its first point (for comparing prices). */
  normalize?: boolean;
  height?: number;
  /** The main chart of a page: as tall as the screen comfortably allows. */
  hero?: boolean;
  /** A level with a meaning of its own, e.g. 0 for a spread. Drawn only inside the visible range. */
  baseline?: number;
  /** Periods shaded behind the lines, e.g. recessions. */
  shade?: { from: string; to: string }[];
  marks?: ChartMark[];
  /** Shaded range between two values, e.g. where an outcome is expected. Drawn in the first panel. */
  band?: { name: string; points: [date: string, low: number, high: number][] };
  /** A fixed scale with two ends, such as fear and greed. What lies beyond `low` and `high` is tinted. */
  scale?: { min: number; max: number; low: number; high: number };
  /** Colour of the page's topic, used while the chart has one line without its own. Several lines keep the fixed palette. */
  tone?: Tone;
  label?: string;
}

const MAX_LINES = INKS.length;

interface Lines {
  key: string;
  /** Colour slot per visible line. A line keeps its slot while others come and go. */
  slots: Record<string, number>;
}

/** A line with a colour of its own comes first, then lines that had one before, then the rest in order. */
function assign(names: string[], wanted: number[], previous: Record<string, number>): Record<string, number> {
  const slots: Record<string, number> = {};
  const place = (name: string, slot: number) => {
    if (slot >= 0 && !(name in slots) && !Object.values(slots).includes(slot)) slots[name] = slot;
  };
  names.forEach((name, i) => place(name, wanted[i]));
  for (const name of names) place(name, previous[name] ?? -1);
  for (const name of names) {
    if (name in slots) continue;
    const used = new Set(Object.values(slots));
    const free = Array.from({ length: MAX_LINES }, (_, i) => i).find((i) => !used.has(i));
    if (free === undefined) break;
    slots[name] = free;
  }
  return slots;
}

/** The day of the observation nearest to the pointer, whichever line it is on. The marker on the line stands there too. */
function nearestDay(lines: { points: Observation[] }[], ms: number): number {
  let best = ms;
  let least = Infinity;
  for (const { points } of lines) {
    let lo = 0;
    let hi = points.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (Date.parse(points[mid][0]) < ms) lo = mid + 1;
      else hi = mid;
    }
    for (const point of [points[lo - 1], points[lo]]) {
      if (!point) continue;
      const day = Date.parse(point[0]);
      if (Math.abs(day - ms) < least) [least, best] = [Math.abs(day - ms), day];
    }
  }
  return best;
}

/** Last observation at or before a day, unless it is long out of date there. */
function valueAt(points: Observation[], freq: Frequency, ms: number): Observation | null {
  let lo = 0;
  let hi = points.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (Date.parse(points[mid][0]) <= ms) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (found < 0) return null;
  const reach = { D: 6, W: 13, M: 62, Q: 184, A: 731 }[freq] * 86_400_000;
  return ms - Date.parse(points[found][0]) <= reach ? points[found] : null;
}

/** One panel per unit, stacked over a shared time axis. Two scales never share one panel. */
export function LineChart({ series, normalize = false, height = 400, hero = false, baseline, shade, marks, band, scale, tone, label }: Props) {
  const { theme } = useSettings();
  const { t, lang } = useT();

  const owners = useMemo(() => series.map((s) => s.name), [series]);
  const wanted = useMemo(() => series.map((s) => INKS.indexOf(s.ink as Ink)), [series]);
  // One line with a meaning is enough: then the whole chart uses colours that fit beside it.
  const inked = wanted.some((slot) => slot >= 0);
  const key = `${inked}|${owners.join("|")}`;
  const [lines, setLines] = useState<Lines>(() => ({ key, slots: assign(owners, wanted, {}) }));
  let current = lines;
  if (lines.key !== key) {
    current = { key, slots: assign(owners, wanted, lines.slots) };
    setLines(current);
  }
  const { slots } = current;
  const slotOf = (s: LineSeries) => slots[s.name];
  const colors = inked ? INKS.map(inkVar) : seriesColors(theme);
  const alone = owners.length !== 1 ? "" : series[0].ink ? inkVar(series[0].ink) : tone ? toneVar(tone) : "";
  const full = Object.keys(slots).length >= MAX_LINES;

  const toggle = (name: string) =>
    setLines((state) => {
      if (name in state.slots) {
        if (Object.keys(state.slots).length === 1) return state;
        const rest = { ...state.slots };
        delete rest[name];
        return { ...state, slots: rest };
      }
      const used = new Set(Object.values(state.slots));
      // Up to eight lines each have their own colour, so switching one off and on brings the same one back.
      const at = owners.indexOf(name);
      const own = wanted[at] >= 0 ? wanted[at] : at;
      const slot = own < MAX_LINES && !used.has(own) ? own : Array.from({ length: MAX_LINES }, (_, i) => i).find((i) => !used.has(i));
      return slot === undefined ? state : { ...state, slots: { ...state.slots, [name]: slot } };
    });

  const { option, panels, intraday } = useMemo(() => {
    const p = chartPalette(theme);
    const palette = inked ? INKS.map(inkColor) : seriesColors(theme);
    const own = owners.length !== 1 ? "" : series[0].ink ? inkColor(series[0].ink) : tone ? toneColor(tone) : "";
    const visible = series
      .filter((s) => s.name in slots && s.points.length > 0)
      .map((s) => {
        const base = s.points[0][1];
        const rebased = normalize && base > 0;
        return {
          ...s,
          unit: normalize ? t("indexStart") : s.unit,
          color: own || palette[slots[s.name]],
          points: rebased ? s.points.map(([d, v]): Observation => [d, (v / base) * 100]) : s.points,
        };
      });
    const units = [...new Set(visible.map((s) => s.unit))];
    const intraday = visible.some((s) => s.points[0][0].includes("T"));
    const count = Math.max(1, units.length);
    // Percentages keep the panels equal at any canvas height.
    const gap = 7;
    const top = 6;
    const bottom = 2;
    const each = (100 - top - bottom - gap * (count - 1)) / count;
    const areas = [
      ...(shade ?? []).map((a) => [{ xAxis: a.from, itemStyle: { color: theme === "dark" ? "rgba(147,164,192,.12)" : "rgba(93,99,112,.10)" } }, { xAxis: a.to }]),
      ...(scale ? [[{ yAxis: scale.min, itemStyle: { color: p.down, opacity: 0.07 } }, { yAxis: scale.low }], [{ yAxis: scale.high, itemStyle: { color: p.up, opacity: 0.07 } }, { yAxis: scale.max }]] : []),
    ];
    const points = visible.reduce((sum, s) => sum + s.points.length, 0);

    const built = {
      useUTC: !intraday,
      animation: points < 3000,
      animationDuration: 350,
      animationDurationUpdate: 250,
      textStyle: { color: p.text, fontFamily: "inherit" },
      grid: units.map((_, i) => ({ left: 8, right: 14, ...(count === 1 ? { top: 28, bottom: 4 } : { top: `${top + i * (each + gap)}%`, height: `${each}%` }), containLabel: true })),
      axisPointer: { link: [{ xAxisIndex: "all" }] },
      tooltip: {
        trigger: "axis",
        ...tooltipBase(theme),
        axisPointer: pointerLine(theme),
        formatter: (params: unknown) => {
          const pointer = Number((Array.isArray(params) ? params[0] : params)?.axisValue);
          if (!Number.isFinite(pointer)) return "";
          const ms = nearestDay(visible, pointer);
          const found = visible.flatMap((s) => {
            const at = valueAt(s.points, s.frequency, ms);
            return at ? [{ ...s, value: at[1], date: fmtDate(at[0], s.frequency, lang) }] : [];
          });
          if (found.length === 0) return "";
          // What all lines share stands once on top. A line names its own date or unit only where it differs.
          const date = found.every((s) => s.date === found[0].date) ? found[0].date : "";
          const unit = found.every((s) => s.unit === found[0].unit) ? found[0].unit : "";
          const rows = found.map((s) => {
            const own = [unit ? "" : s.unit, date ? "" : s.date].filter(Boolean).join(" · ");
            return `${tooltipRow(s.color, s.name, fmtReading(s.value, s.points, lang))}${own && `<div style="opacity:.65;font-size:11px;padding-left:18px">${escapeHtml(own)}</div>`}`;
          });
          if (date || unit) rows.unshift(`<div style="opacity:.75">${escapeHtml([date, unit].filter(Boolean).join(" · "))}</div>`);
          const range = band && valueAt(band.points.map(([d, low]): Observation => [d, low]), "M", ms);
          const at = range && range[0] !== band.points[0][0] ? band.points.find(([d]) => d === range[0]) : undefined;
          if (at) rows.push(`<div style="margin-top:3px;padding-left:18px;opacity:.8">${escapeHtml(band!.name)}: ${fmtReading(at[1], [], lang)} … ${fmtReading(at[2], [], lang)}</div>`);
          return rows.join("");
        },
      },
      xAxis: units.map((_, i) => ({
        type: "time",
        gridIndex: i,
        axisLine: { lineStyle: { color: p.axis } },
        axisTick: { show: false },
        axisLabel: { show: i === count - 1, color: p.muted, fontSize: 11, hideOverlap: true, formatter: (v: number) => fmtTick(v, intraday, lang) },
        splitLine: { show: false },
      })),
      yAxis: units.map((unit, i) => {
        const values = visible.filter((s) => s.unit === unit).flatMap((s) => s.points.map(([, v]) => v));
        if (band && i === 0) for (const [, low, high] of band.points) values.push(low, high);
        const min = values.reduce((a, b) => Math.min(a, b), Infinity);
        const max = values.reduce((a, b) => Math.max(a, b), -Infinity);
        return {
          type: "value",
          gridIndex: i,
          name: unit,
          nameLocation: "end",
          nameGap: 10,
          nameTextStyle: { color: p.muted, fontSize: 11, align: "left", padding: [0, 0, 0, -4] },
          ...(scale ? { min: scale.min, max: scale.max } : { scale: true }),
          splitNumber: count > 2 ? 3 : 5,
          axisLabel: { color: p.muted, fontSize: 11, formatter: axisFormatter(scale?.min ?? min, scale?.max ?? max, lang), hideOverlap: true },
          splitLine: { lineStyle: { color: p.grid, type: "solid", width: 1 } },
        };
      }),
      // Pinch on a phone, ctrl + wheel on a desktop. A plain scroll keeps moving the page.
      dataZoom: [{ type: "inside", xAxisIndex: units.map((_, i) => i), zoomOnMouseWheel: "ctrl", moveOnMouseWheel: false, moveOnMouseMove: true, preventDefaultMouseMove: false, throttle: 50 }],
      series: [
        ...visible.map((s) => {
          const panel = units.indexOf(s.unit);
          const firstInPanel = visible.find((x) => x.unit === s.unit) === s;
          const values = visible.filter((x) => x.unit === s.unit).flatMap((x) => x.points.map(([, v]) => v));
          // A projection has few points with nothing between them.
          const line = s.dashed ? s.points : withGaps(s.points, s.frequency);
          const level = normalize ? 100 : baseline;
          const inRange = level !== undefined && values.some((v) => v <= level) && values.some((v) => v >= level);
          return {
            name: s.name,
            type: "line",
            xAxisIndex: panel,
            yAxisIndex: panel,
            showSymbol: s.points.length <= 30,
            symbol: "circle",
            symbolSize: 6,
            sampling: line.length === s.points.length ? "lttb" : undefined,
            lineStyle: { width: 2, type: s.dashed ? "dashed" : "solid", color: s.color, cap: "round", join: "round" },
            itemStyle: { color: s.color },
            emphasis: { focus: "series", scale: 1.6, lineStyle: { width: 2 } },
            blur: { lineStyle: { opacity: 0.35 } },
            areaStyle: own && !s.dashed ? { origin: "start", color: areaUnder(own) } : undefined,
            data: line,
            markLine: firstInPanel && inRange ? { silent: true, symbol: "none", animation: false, label: { show: false }, lineStyle: { color: p.muted, type: "dashed", width: 1 }, data: [{ yAxis: level }] } : undefined,
            markArea: firstInPanel && areas.length ? { silent: true, animation: false, data: areas } : undefined,
          };
        }),
        ...(band && visible.length > 0
          ? [
              { data: band.points.map(([d, low]) => [d, low]) },
              { data: band.points.map(([d, low, high]) => [d, high - low]), areaStyle: { color: visible[0].color, opacity: 0.12 } },
            ].map((part) => ({ ...part, name: band.name, type: "line", xAxisIndex: 0, yAxisIndex: 0, stack: "band", stackStrategy: "all", silent: true, showSymbol: false, lineStyle: { opacity: 0 }, z: 1 }))
          : []),
        ...(marks?.length && units.length > 0
          ? [
              {
                name: "marks",
                type: "scatter",
                xAxisIndex: 0,
                yAxisIndex: 0,
                silent: true,
                symbolSize: 9,
                z: 5,
                data: marks.map((m) => ({
                  value: [m.date, m.value],
                  symbol: m.kind === "high" ? "triangle" : "path://M0,0 L10,0 L5,9 Z",
                  itemStyle: { color: p.text },
                })),
              },
            ]
          : []),
      ],
    };
    return { option: built, panels: count, intraday };
  }, [series, owners, slots, inked, normalize, theme, lang, baseline, shade, marks, band, scale, tone, t]);

  const least = Math.min(...series.map((s) => FINEST_STEP[s.frequency]));
  const ticks = useCallback((from: number, to: number, max: number) => timeTicks(from, to, max, intraday, Number.isFinite(least) ? least : 0), [intraday, least]);

  return (
    <div className={hero ? `flex min-w-0 flex-1 flex-col ${series.length > 1 ? "with-legend" : ""}` : undefined}>
      {series.length > 1 && (
        <ul className="mb-2 flex gap-x-1 gap-y-0.5 max-sm:overflow-x-auto max-sm:whitespace-nowrap max-sm:[scrollbar-width:none] sm:flex-wrap" aria-label={t("legend")}>
          {series
            .map((s) => {
              const on = s.name in slots;
              const last = s.points.at(-1);
              return (
                <li key={s.name} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => toggle(s.name)}
                    aria-pressed={on}
                    disabled={!on && full}
                    title={!on && full ? t("legendFull", { n: MAX_LINES }) : undefined}
                    className={`flex min-h-7 items-center gap-1.5 rounded-md px-1.5 text-left text-xs transition-colors duration-150 hover:bg-panel-2 disabled:cursor-not-allowed ${on ? "text-text" : "text-faint"}`}
                  >
                    <span
                      aria-hidden
                      className="h-0 w-3.5 shrink-0 border-t-[3px]"
                      style={{ borderColor: on ? alone || colors[slotOf(s)] : "var(--border)", borderStyle: s.dashed ? "dashed" : "solid" }}
                    />
                    <span>{s.name}</span>
                    {last && !s.dashed && <span className="tabular-nums text-muted">{normalize ? fmtPct((last[1] / s.points[0][1] - 1) * 100, lang) : `${fmtReading(last[1], s.points, lang)}${s.unit?.startsWith("%") ? "%" : ""}`}</span>}
                  </button>
                </li>
              );
            })}
          {band && (
            <li className="flex min-h-7 shrink-0 items-center gap-1.5 px-1.5 text-xs">
              <span aria-hidden className="h-3 w-3.5 rounded-[3px] opacity-25" style={{ background: alone || colors[0] }} />
              {band.name}
            </li>
          )}
        </ul>
      )}
      <EChart hero={hero} option={option} ticks={ticks} height={height + (panels - 1) * 150} maxVh={panels > 1 ? 76 : 56} minHeight={Math.min(560, 190 * panels + 40)} label={label ?? series.map((s) => s.name).join(", ")} />
    </div>
  );
}
