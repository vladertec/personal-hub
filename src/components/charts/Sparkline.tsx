import { useId } from "react";
import type { Observation } from "@/lib/types";

/** Points beyond this are invisible at card size. */
const MAX_POINTS = 120;

/** A longer silence than this breaks the line, as in the full chart. */
const LONG_GAP = 1500 * 86_400_000;

/**
 * Tiny dependency-free SVG trend line for summary cards. Points sit at their real
 * dates, so an irregular series is not stretched. It takes the topic's colour, or
 * with `signed` the colour of its direction, for prices.
 */
export function Sparkline({ points, height = 36, signed = false, fill = true }: { points: Observation[]; height?: number; signed?: boolean; fill?: boolean }) {
  const id = `s${useId().replace(/\W/g, "")}`;
  if (points.length < 2) return <div style={{ height }} />;
  const step = Math.max(1, Math.ceil(points.length / MAX_POINTS));
  const shown = points.filter((_, i) => i % step === 0 || i === points.length - 1);
  const times = shown.map(([d]) => Date.parse(d));
  const values = shown.map(([, v]) => v);
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const span = times[times.length - 1] - times[0] || 1;
  const path = values
    .map((v, i) => `${i === 0 || times[i] - times[i - 1] > LONG_GAP ? "M" : "L"}${(((times[i] - times[0]) / span) * 100).toFixed(2)},${(height - 2 - ((v - min) / range) * (height - 4)).toFixed(2)}`)
    .join("");
  const color = !signed ? "var(--tone, var(--accent))" : values[values.length - 1] >= values[0] ? "var(--up)" : "var(--down)";
  const whole = path.lastIndexOf("M") === 0;
  return (
    <svg aria-hidden viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }}>
      {fill && whole && (
        <>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.16" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
          <path d={`${path}L100,${height}L0,${height}Z`} fill={`url(#${id})`} />
        </>
      )}
      <path d={path} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
