"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { changeColor, fmtPct, fmtUsd, inkOn } from "@/lib/format";
import { useSettings, useT } from "@/lib/settings";
import type { PeriodId } from "@/lib/types";
import { logoSlug } from "@/workspaces/world-statistics/config/logos";
import { EChart } from "./EChart";
import { chartPalette, escapeHtml, tooltipBase } from "./theme";

export interface TreemapLeaf {
  id: string;
  /** Short label, usually the ticker. Numeric codes use the company name instead. */
  label: string;
  name: string;
  size: number;
  capUsd: number | null;
  change: number | null;
  partial?: boolean;
  /** Rasterised local logo. Absent when we have no permitted file. */
  logo?: string;
}

export interface TreemapGroup {
  name: string;
  children: TreemapLeaf[];
}

interface Props {
  groups: TreemapGroup[];
  period: PeriodId;
  height?: number;
  onSelect?: (id: string) => void;
}

type Level = "full" | "mid" | "tick" | "none";

/**
 * The formatter does not receive the tile's pixel size, so we estimate it from
 * the leaf's share of the chart. Group headers and gaps take part of the box,
 * which is why the usable area is smaller than width × height.
 */
function tileSide(size: number, total: number, width: number, height: number): number {
  if (total <= 0 || width <= 0 || height <= 0) return 0;
  return Math.sqrt((size / total) * width * height * 0.7);
}

function fit(text: string, side: number, font: number): string {
  const max = Math.max(3, Math.floor((side - 14) / (font * 0.56)));
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function levelFor(side: number): Level {
  if (side >= 108) return "full";
  if (side >= 72) return "mid";
  if (side >= 42) return "tick";
  return "none";
}

function styleKey(index: number) {
  return String(index);
}

/** Area is whatever `size` the caller passed (market cap or equal). Colour is the period return. */
export function Treemap({ groups, period, height = 620, onSelect }: Props) {
  const { theme } = useSettings();
  const { t, lang } = useT();
  const box = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState({ w: 960, h: 520 });
  const [zoom, setZoom] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 40) return;
      const w = Math.round(r.width / 24) * 24;
      const h = Math.round(r.height / 24) * 24;
      setPx((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const option = useMemo(() => {
    const p = chartPalette(theme);
    const bg = theme === "dark" ? "#111a2b" : "#ffffff";
    const ordered = groups
      .map((g) => ({
        ...g,
        children: [...g.children].sort((a, b) => b.size - a.size || a.label.localeCompare(b.label)),
      }))
      .sort((a, b) => {
        const as = a.children.reduce((s, c) => s + c.size, 0);
        const bs = b.children.reduce((s, c) => s + c.size, 0);
        return bs - as || a.name.localeCompare(b.name);
      });
    const leaves = ordered.flatMap((g) => g.children);
    const total = leaves.reduce((s, l) => s + l.size, 0) || 1;
    const rich: Record<string, object> = {};

    leaves.forEach((leaf, index) => {
      const side = tileSide(leaf.size, total, px.w, px.h);
      // Tiny tiles get a plain ticker. Zoom reveals it; they do not need a custom style.
      if (levelFor(side) === "none") return;
      const ink = inkOn(changeColor(leaf.change, period, theme));
      const key = styleKey(index);
      const nameSize = side >= 150 ? 16 : side >= 108 ? 14 : 12;
      rich[`n${key}`] = {
        fontSize: nameSize,
        fontWeight: 600,
        lineHeight: nameSize + 4,
        align: "center",
        color: ink,
      };
      rich[`c${key}`] = {
        fontSize: Math.max(nameSize - 2, 11),
        fontWeight: 600,
        lineHeight: nameSize + 2,
        align: "center",
        color: ink,
      };
      rich[`t${key}`] = {
        fontSize: side >= 72 ? 13 : 11,
        fontWeight: 600,
        lineHeight: 15,
        align: "center",
        color: ink,
      };
      if (leaf.logo) {
        const logo = side >= 140 ? 26 : 20;
        rich[`g${key}`] = { backgroundColor: { image: leaf.logo }, width: logo, height: logo, align: "center" };
      }
    });

    return {
      animation: false,
      tooltip: {
        ...tooltipBase(theme),
        formatter: (x: { data: { leaf?: TreemapLeaf; name: string } }) => {
          const leaf = x.data.leaf;
          if (!leaf) return `<b>${escapeHtml(x.data.name)}</b>`;
          const slug = logoSlug(leaf.id);
          const mark = slug ? `<img src="/logos/${slug}.svg" width="16" height="16" style="vertical-align:-3px;background:#fff;border-radius:3px;padding:1px" alt="" /> ` : "";
          return `${mark}<b>${escapeHtml(leaf.name)}</b> · ${escapeHtml(leaf.label)}<br/>${fmtPct(leaf.change, lang)}${leaf.partial ? " *" : ""}<br/><span style="opacity:.75">${fmtUsd(leaf.capUsd, lang)}</span>`;
        },
      },
      series: [
        {
          type: "treemap",
          roam: "scale",
          scaleLimit: { min: 1, max: 16 },
          nodeClick: false,
          breadcrumb: { show: false },
          width: "100%",
          height: "100%",
          top: 0,
          left: 0,
          squareRatio: 1,
          // levels[0] = invisible root, [1] = groups, [2] = companies
          levels: [
            { itemStyle: { borderWidth: 0, gapWidth: 3, color: bg, borderColor: bg }, upperLabel: { show: false } },
            {
              itemStyle: { borderWidth: 0, gapWidth: 2, borderColor: bg, color: bg },
              upperLabel: { show: true, height: 18, color: p.muted, fontSize: 11, fontWeight: 600, overflow: "truncate", formatter: "{b}" },
            },
            { itemStyle: { borderWidth: 1, gapWidth: 1, borderColor: bg, borderRadius: 4 } },
          ],
          label: {
            show: true,
            position: "inside",
            align: "center",
            verticalAlign: "middle",
            overflow: "truncate",
            formatter: (x: { data: { leaf?: TreemapLeaf; labelIndex?: number } }) => {
              const leaf = x.data.leaf;
              const index = x.data.labelIndex;
              if (!leaf || index === undefined) return "";
              const side = tileSide(leaf.size, total, px.w, px.h);
              const level = levelFor(side);
              if (level === "none") return leaf.label;
              const key = styleKey(index);
              const pct = `${fmtPct(leaf.change, lang)}${leaf.partial ? "*" : ""}`;
              if (level === "tick") return `{t${key}|${fit(leaf.label, side, 12)}}`;
              const nameSize = side >= 150 ? 16 : side >= 108 ? 14 : 12;
              const title = fit(leaf.name.length * nameSize * 0.56 <= side - 16 ? leaf.name : leaf.label, side, nameSize);
              if (level === "mid") return `{n${key}|${title}}\n{c${key}|${pct}}`;
              const logo = leaf.logo ? `{g${key}| }\n` : "";
              return `${logo}{n${key}|${title}}\n{c${key}|${pct}}`;
            },
            rich,
          },
          // The estimate can be a little high. A tile that is actually a thin sliver drops its text.
          labelLayout: (params: { rect: { width: number; height: number } }) => {
            const { width, height: h } = params.rect;
            if (width < 34 || h < 16) return { fontSize: 0 };
            return {};
          },
          data: (() => {
            let labelIndex = 0;
            return ordered.map((g) => ({
              name: g.name,
              children: g.children.map((leaf) => ({
                name: leaf.label,
                value: Math.max(leaf.size, 0.0001),
                leaf,
                labelIndex: labelIndex++,
                itemStyle: { color: changeColor(leaf.change, period, theme) },
              })),
            }));
          })(),
        },
      ],
    };
  }, [groups, period, theme, lang, px]);

  return (
    <div ref={box} className="relative" onWheel={(e) => e.ctrlKey && setZoomed(true)} onTouchMove={(e) => e.touches.length > 1 && setZoomed(true)}>
      <EChart
        map
        key={zoom}
        option={option}
        label={t("view.heatmap")}
        height={height}
        maxVh={68}
        onClick={(x) => {
          const leaf = (x.data as { leaf?: TreemapLeaf } | undefined)?.leaf;
          if (leaf && onSelect) onSelect(leaf.id);
        }}
      />
      {zoomed && (
        <button
          type="button"
          onClick={() => {
            setZoom((z) => z + 1);
            setZoomed(false);
          }}
          className="absolute bottom-2 right-2 z-10 min-h-8 rounded-md border border-border bg-panel px-3 text-xs hover:border-accent pointer-coarse:min-h-11"
        >
          {t("resetZoom")}
        </button>
      )}
    </div>
  );
}
