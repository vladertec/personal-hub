"use client";

import type { EChartsCoreOption, EChartsType } from "echarts/core";
import { useCallback, useEffect, useRef } from "react";
import { loadCharts } from "./load";

interface Props {
  option: EChartsCoreOption;
  height?: number;
  /** Caps the chart at a share of the viewport so a phone does not get a desktop-height canvas. */
  maxVh?: number;
  minHeight?: number;
  /** Takes its height from the screen, see .chart-hero. */
  hero?: boolean;
  /** What the chart shows, for screen readers. The numbers are in the table view. */
  label?: string;
  /** Labels of the time axes for the visible range and the number that fits. Asked again after a resize or a zoom. */
  ticks?: (from: number, to: number, max: number) => number[];
  onClick?: (params: { name?: string; data?: unknown; seriesName?: string; value?: unknown }) => void;
}

/** Width that keeps neighbouring date labels apart. */
const LABEL_WIDTH = 78;

const REPLACE = ["series", "grid", "xAxis", "yAxis", "dataZoom"];

/** Thin ECharts wrapper: lazy-loads the library, resizes with its container, disposes on unmount. */
export function EChart({ option, height = 380, maxVh = 52, minHeight = 220, hero = false, label, ticks, onClick }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<EChartsType | null>(null);
  const clickRef = useRef(onClick);
  const optionRef = useRef(option);
  const ticksRef = useRef(ticks);

  useEffect(() => {
    clickRef.current = onClick;
  }, [onClick]);

  const placeTicks = useCallback(() => {
    const instance = chart.current;
    if (!instance || !ticksRef.current) return;
    const state = instance.getOption() as { dataZoom?: { startValue?: number; endValue?: number }[]; xAxis?: unknown[] };
    const { startValue: from, endValue: to } = state.dataZoom?.[0] ?? {};
    if (from === undefined || to === undefined || !state.xAxis) return;
    const customValues = ticksRef.current(from, to, Math.max(2, Math.floor(instance.getWidth() / LABEL_WIDTH)));
    instance.setOption({ xAxis: state.xAxis.map(() => ({ axisLabel: { customValues } })) });
  }, []);

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;

    // ECharts cancels every wheel event over the chart, also those it does not use, and the page
    // would stop scrolling there. It gets to see only ctrl + wheel, which zooms.
    const box = el.current;
    const keepScrolling = (e: Event) => {
      if (!(e as WheelEvent).ctrlKey) e.stopPropagation();
    };
    box?.addEventListener("wheel", keepScrolling, { capture: true, passive: true });
    box?.addEventListener("mousewheel", keepScrolling, { capture: true, passive: true });

    const start = ({ default: echarts }: Awaited<ReturnType<typeof loadCharts>>) => {
      if (disposed || !el.current) return;
      const instance = echarts.init(el.current);
      chart.current = instance;
      instance.setOption(optionRef.current, { replaceMerge: REPLACE });
      placeTicks();
      instance.on("datazoom", placeTicks);
      instance.on("click", (p) => clickRef.current?.(p as Parameters<NonNullable<Props["onClick"]>>[0]));
      observer = new ResizeObserver(() => {
        instance.resize();
        placeTicks();
      });
      observer.observe(el.current);
    };
    // Without the library the numbers beside the chart and the table still work.
    loadCharts().then(start, () => {});

    return () => {
      disposed = true;
      box?.removeEventListener("wheel", keepScrolling, true);
      box?.removeEventListener("mousewheel", keepScrolling, true);
      observer?.disconnect();
      chart.current?.dispose();
      chart.current = null;
    };
  }, [placeTicks]);

  useEffect(() => {
    optionRef.current = option;
    ticksRef.current = ticks;
    chart.current?.setOption(option, { replaceMerge: REPLACE, lazyUpdate: !ticks });
    placeTicks();
  }, [option, ticks, placeTicks]);

  return <div ref={el} role="img" aria-label={label} style={hero ? undefined : { height: `min(${maxVh}vh, ${height}px)`, minHeight }} className={`w-full ${hero ? "chart-hero" : ""}`} />;
}
