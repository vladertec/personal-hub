"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

/*
 * Points and lines in plain SVG. A few hundred marks do not need a chart library, so these pages
 * open without loading one, follow the theme through CSS and move smoothly when a filter changes.
 */

export interface Mark {
  id: string;
  x: number;
  y: number;
  color: string;
  /** Written beside the mark where there is room. Marks earlier in the list are served first. */
  label?: string;
  size?: number;
  hollow?: boolean;
  /** Error of the value, drawn as a thin line. */
  low?: number;
  high?: number;
  faint?: boolean;
  tip: ReactNode;
}

export interface Path {
  id: string;
  color: string;
  points: { x: number; y: number }[];
  /** Keeps its height until the next point: a record stands until it is beaten. */
  step?: boolean;
  dashed?: boolean;
  width?: number;
  /** Name at the right end. */
  label?: string;
}

export interface Axis {
  kind: "linear" | "log" | "time";
  domain: [number, number];
  format: (value: number) => string;
  /** Tick values for the number that fits. Without it round numbers are used. */
  ticks?: (from: number, to: number, count: number) => number[];
  name?: string;
}

interface Box {
  width: number;
  height: number;
}

const FONT = 11;
const REACH = 36;
/** The first names of the list may lie on a line if nothing else is free. */
const ALWAYS = 3;

/** 1, 2 and 5 times a power of ten. */
export function niceTicks(from: number, to: number, count: number): number[] {
  const rough = (to - from) / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s >= rough) ?? 10 * power;
  const list: number[] = [];
  for (let v = Math.ceil(from / step) * step; v <= to + step * 1e-6; v += step) list.push(Number(v.toPrecision(12)));
  return list;
}

export function logTicks(from: number, to: number, count: number): number[] {
  const all = (steps: number[]) => {
    const list: number[] = [];
    for (let p = Math.floor(Math.log10(from)); p <= Math.ceil(Math.log10(to)); p++) for (const s of steps) if (s * 10 ** p >= from * 0.999 && s * 10 ** p <= to * 1.001) list.push(Number((s * 10 ** p).toPrecision(6)));
    return list;
  };
  const full = all([1, 2, 5]);
  if (full.length <= count) return full;
  const half = all([1, 3]);
  return half.length <= count ? half : all([1]);
}

const place = (axis: Axis, value: number) => {
  const [a, b] = axis.kind === "log" ? axis.domain.map(Math.log) : axis.domain;
  return ((axis.kind === "log" ? Math.log(value) : value) - a) / (b - a || 1);
};

function ticksOf(axis: Axis, count: number): number[] {
  if (axis.ticks) return axis.ticks(...axis.domain, count);
  if (axis.kind === "log") return logTicks(...axis.domain, count);
  const ticks = niceTicks(...axis.domain, count);
  // One lonely number is no scale.
  return ticks.length > 2 ? ticks : niceTicks(...axis.domain, count * 2);
}

const widthOf = (text: string) => text.length * FONT * 0.58;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The widths are estimates, so a name keeps its exact distance on the side of its mark. */
type Spot = Rect & { anchor: "start" | "middle" | "end" };
const ANCHOR = { start: 0, middle: 0.5, end: 1 };
const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Box | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((was) => (was && Math.abs(was.width - width) < 1 && Math.abs(was.height - height) < 1 ? was : { width, height }));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

export function Plot({ marks, paths = [], x, y, hero = false, height = 300, label }: { marks: Mark[]; paths?: Path[]; x: Axis; y: Axis; hero?: boolean; height?: number; label: string }) {
  const [box, size] = useSize();
  const [active, setActive] = useState<string | null>(null);
  const clip = useId();

  const drawing = useMemo(() => {
    if (!size || size.width < 40) return null;
    const { width, height: tall } = size;
    const yTicks = ticksOf(y, Math.max(2, Math.floor(tall / 56)));
    const left = Math.ceil(Math.max(20, ...yTicks.map((v) => widthOf(y.format(v))))) + 14;
    const tail = Math.max(0, ...paths.map((p) => (p.label ? widthOf(p.label) + 10 : 0)));
    const frame = { left, right: Math.max(14, tail), top: y.name ? 20 : 8, bottom: x.name ? 38 : 22 };
    const inner = { w: width - frame.left - frame.right, h: tall - frame.top - frame.bottom };
    const px = (v: number) => frame.left + place(x, v) * inner.w;
    const py = (v: number) => frame.top + (1 - place(y, v)) * inner.h;
    const xTicks = ticksOf(x, Math.max(2, Math.floor(inner.w / (x.kind === "time" ? 56 : 72)))).filter((v) => px(v) >= frame.left - 1 && px(v) <= width - frame.right + 1);

    const strokes: Rect[] = [];
    const lines = paths.map((p) => {
      let d = "";
      let last = { x: 0, y: 0 };
      const stroke = (a: typeof last, b: typeof last) => {
        // A slanted line is covered by short boxes along it.
        const parts = a.x === b.x || a.y === b.y ? 1 : 8;
        for (let k = 0; k < parts; k++) {
          const [p0, p1] = [k / parts, (k + 1) / parts].map((f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }));
          strokes.push({ x: Math.min(p0.x, p1.x), y: Math.min(p0.y, p1.y) - 1, w: Math.abs(p1.x - p0.x) + 1, h: Math.abs(p1.y - p0.y) + 2 });
        }
      };
      p.points.forEach((point, i) => {
        const at = { x: px(Math.min(Math.max(point.x, x.domain[0]), x.domain[1])), y: py(point.y) };
        d += i === 0 ? `M${at.x.toFixed(1)} ${at.y.toFixed(1)}` : p.step ? `H${at.x.toFixed(1)}V${at.y.toFixed(1)}` : `L${at.x.toFixed(1)} ${at.y.toFixed(1)}`;
        if (i > 0 && p.step) {
          stroke(last, { x: at.x, y: last.y });
          stroke({ x: at.x, y: last.y }, at);
        } else if (i > 0) stroke(last, at);
        last = at;
      });
      return { ...p, d, last };
    });
    const dots = marks.filter((m) => m.x >= x.domain[0] && m.x <= x.domain[1]).map((m) => ({ ...m, cx: px(m.x), cy: py(m.y), r: m.size ?? 4.5 }));
    // Two lines that end side by side would print their names over each other.
    const ends = lines.filter((l) => l.label && l.points.length).map((l) => ({ id: l.id, x: l.last.x + 6, y: l.last.y, text: l.label! })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 13);
    // Names take the first free place around their mark. One without a free place stays in the tooltip.
    const taken: Rect[] = dots.map((d) => ({ x: d.cx - d.r - 1, y: d.cy - d.r - 1, w: 2 * d.r + 2, h: 2 * d.r + 2 })).concat(ends.map((e) => ({ x: e.x, y: e.y - 7, w: widthOf(e.text) + 4, h: 14 })));
    const names: { id: string; x: number; y: number; text: string; anchor: Spot["anchor"]; faint?: boolean }[] = [];
    for (const [i, d] of dots.entries()) {
      if (!d.label) continue;
      const w = widthOf(d.label);
      const spots = ([
        { x: d.cx + d.r + 4, y: d.cy - 7, w, h: 14, anchor: "start" },
        { x: d.cx - d.r - 4 - w, y: d.cy - 7, w, h: 14, anchor: "end" },
        { x: d.cx - w / 2, y: d.cy - d.r - 17, w, h: 14, anchor: "middle" },
        { x: d.cx - d.r - w, y: d.cy - d.r - 15, w, h: 14, anchor: "end" },
        { x: d.cx + d.r, y: d.cy - d.r - 15, w, h: 14, anchor: "start" },
        { x: d.cx - w / 2, y: d.cy + d.r + 3, w, h: 14, anchor: "middle" },
        { x: d.cx + d.r, y: d.cy + d.r + 1, w, h: 14, anchor: "start" },
        { x: d.cx - d.r - w, y: d.cy + d.r + 1, w, h: 14, anchor: "end" },
      ] satisfies Spot[]).filter((s) => s.x >= frame.left && s.x + s.w <= width && s.y >= 0 && s.y + s.h <= tall - frame.bottom && !taken.some((t) => hits(s, t)));
      const free = spots.find((s) => !strokes.some((l) => hits(s, l))) ?? (i < ALWAYS ? spots[0] : undefined);
      if (!free) continue;
      taken.push(free);
      names.push({ id: d.id, x: free.x + free.w * ANCHOR[free.anchor], y: free.y + 11, anchor: free.anchor, text: d.label, faint: d.faint });
    }

    return { width, tall, frame, inner, xTicks, yTicks, px, py, dots, names, lines, ends };
  }, [size, marks, paths, x, y]);

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawing) return;
    const at = e.currentTarget.getBoundingClientRect();
    const [mx, my] = [e.clientX - at.left, e.clientY - at.top];
    let best: string | null = null;
    let least = e.pointerType === "touch" ? REACH * 1.4 : REACH;
    for (const d of drawing.dots) {
      const far = Math.hypot(d.cx - mx, d.cy - my) + (d.faint ? 8 : 0);
      if (far < least) [least, best] = [far, d.id];
    }
    setActive(best);
  };
  const shown = drawing?.dots.find((d) => d.id === active);

  return (
    <div
      ref={box}
      data-chart
      role="img"
      aria-label={label}
      onPointerMove={move}
      onPointerDown={move}
      onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      style={hero ? undefined : { height }}
      className={`relative w-full select-none ${hero ? "chart-hero" : ""}`}
    >
      {drawing && (
        <svg aria-hidden width={drawing.width} height={drawing.tall} className="absolute inset-0" style={{ fontSize: FONT }}>
          <clipPath id={clip}><rect x={drawing.frame.left} y={0} width={drawing.width - drawing.frame.left} height={drawing.tall} /></clipPath>
          {drawing.yTicks.map((v) => (
            <g key={v}>
              <line x1={drawing.frame.left} x2={drawing.width - drawing.frame.right} y1={drawing.py(v)} y2={drawing.py(v)} stroke="var(--border)" strokeOpacity={0.6} />
              <text x={drawing.frame.left - 8} y={drawing.py(v) + 4} textAnchor="end" fill="var(--muted)">{y.format(v)}</text>
            </g>
          ))}
          {drawing.xTicks.map((v) => <text key={v} x={drawing.px(v)} y={drawing.tall - drawing.frame.bottom + 16} textAnchor="middle" fill="var(--muted)">{x.format(v)}</text>)}
          {y.name && <text x={0} y={10} fill="var(--muted)">{y.name}</text>}
          {x.name && <text x={drawing.width - drawing.frame.right} y={drawing.tall - 4} textAnchor="end" fill="var(--muted)">{x.name}</text>}
          <g clipPath={`url(#${clip})`}>
            {drawing.lines.map((l) => <path key={l.id} d={l.d} fill="none" stroke={l.color} strokeWidth={l.width ?? 2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={l.dashed ? "4 5" : undefined} className="plot-line" />)}
            {drawing.dots.map((d) => d.low != null && d.high != null && (active === d.id || !d.faint) && <line key={d.id} x1={d.cx} x2={d.cx} y1={drawing.py(d.low)} y2={drawing.py(d.high)} stroke={d.color} strokeOpacity={active === d.id ? 0.9 : 0.35} strokeWidth={1.5} />)}
            {drawing.dots.map((d) => (
              <circle key={d.id} cx={d.cx} cy={d.cy} r={active === d.id ? d.r + 2 : d.r} fill={d.hollow ? "var(--panel)" : d.color} stroke={d.hollow ? d.color : "none"} strokeWidth={2} opacity={d.faint && active !== d.id ? 0.4 : 1} className="plot-dot" />
            ))}
          </g>
          {drawing.names.map((n) => <text key={n.id} x={n.x} y={n.y} textAnchor={n.anchor} fill={n.faint ? "var(--muted)" : "var(--text)"} stroke="var(--panel)" strokeWidth={3} paintOrder="stroke">{n.text}</text>)}
          {drawing.ends.map((n) => <text key={n.id} x={n.x} y={n.y + 4} fill="var(--text)" fontWeight={600}>{n.text}</text>)}
        </svg>
      )}
      {drawing && shown && (
        <div
          className="pointer-events-none absolute z-20 w-max max-w-[min(17rem,85%)] rounded-lg border border-border bg-panel-2 px-2.5 py-2 text-xs leading-relaxed"
          style={{
            left: shown.cx > drawing.width / 2 ? undefined : shown.cx + 12,
            right: shown.cx > drawing.width / 2 ? drawing.width - shown.cx + 12 : undefined,
            top: shown.cy > drawing.tall / 2 ? undefined : shown.cy + 8,
            bottom: shown.cy > drawing.tall / 2 ? drawing.tall - shown.cy + 8 : undefined,
          }}
        >
          {shown.tip}
        </div>
      )}
    </div>
  );
}
