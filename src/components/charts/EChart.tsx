"use client";

import type { EChartsCoreOption, EChartsType } from "echarts/core";
import { useCallback, useEffect, useRef } from "react";
import { afterPaint, loadCharts, loadMap } from "./load";

interface Props {
  option: EChartsCoreOption;
  height?: number;
  /** Caps the chart at a share of the viewport so a phone does not get a desktop-height canvas. */
  maxVh?: number;
  minHeight?: number;
  /** Takes its height from the screen, see .chart-hero. */
  hero?: boolean;
  /** A map of rectangles, which needs a part of the library of its own. */
  map?: boolean;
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
export function EChart({ option, height = 380, maxVh = 52, minHeight = 220, hero = false, map = false, label, ticks, onClick }: Props) {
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
    let stop = () => {};

    // ECharts cancels every wheel event over the chart, also those it does not use, and the page
    // would stop scrolling there. It gets to see only ctrl + wheel, which zooms.
    const box = el.current;
    const keepScrolling = (e: Event) => {
      if (!(e as WheelEvent).ctrlKey) e.stopPropagation();
    };
    box?.addEventListener("wheel", keepScrolling, { capture: true, passive: true });
    box?.addEventListener("mousewheel", keepScrolling, { capture: true, passive: true });

    const start = (library: Awaited<ReturnType<typeof loadCharts>>) => {
      if (disposed || !el.current) return;
      const pixels = Math.max(1, window.devicePixelRatio);
      const instance = library.default.init(el.current, null, { devicePixelRatio: pixels });
      chart.current = instance;
      // A canvas is drawn for one density of pixels. On another monitor or at another zoom it would be stretched and look soft.
      const density = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      const redraw = () => {
        if (Math.max(1, window.devicePixelRatio) === pixels) return;
        stop();
        start(library);
      };
      density.addEventListener("change", redraw);
      window.addEventListener("resize", redraw);
      instance.setOption(optionRef.current, { replaceMerge: REPLACE });
      placeTicks();
      instance.on("datazoom", placeTicks);
      instance.on("click", (p) => clickRef.current?.(p as Parameters<NonNullable<Props["onClick"]>>[0]));
      const observer = new ResizeObserver(() => {
        // It reports once at the start, when nothing has changed yet.
        if (!el.current || (el.current.clientWidth === instance.getWidth() && el.current.clientHeight === instance.getHeight())) return;
        instance.resize();
        placeTicks();
      });
      observer.observe(el.current);
      stop = () => {
        density.removeEventListener("change", redraw);
        window.removeEventListener("resize", redraw);
        observer.disconnect();
        instance.dispose();
        chart.current = null;
      };
    };
    // Without the library the numbers beside the chart and the table still work.
    afterPaint().then(map ? loadMap : loadCharts).then(start, () => {});

    return () => {
      disposed = true;
      box?.removeEventListener("wheel", keepScrolling, true);
      box?.removeEventListener("mousewheel", keepScrolling, true);
      stop();
    };
  }, [placeTicks, map]);

  useEffect(() => {
    optionRef.current = option;
    ticksRef.current = ticks;
    chart.current?.setOption(option, { replaceMerge: REPLACE, lazyUpdate: !ticks });
    placeTicks();
  }, [option, ticks, placeTicks]);

  return <div ref={el} role="img" aria-label={label} style={hero ? undefined : { height: `min(${maxVh}vh, ${height}px)`, minHeight }} className={`w-full ${hero ? "chart-hero" : ""}`} />;
}
