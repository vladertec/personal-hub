"use client";

import { useState } from "react";

export interface Column {
  id: string;
  /** Names the column in the line above the chart. */
  label: string;
  value: number;
  /** Short text under the axis. Leave it out where neighbours would touch. */
  tick?: string;
}

interface Props {
  columns: Column[];
  format: (value: number) => string;
  /** What the chart shows, for screen readers. */
  label: string;
  /** Pixels, or any CSS length. */
  height?: number | string;
  /** The main chart of a page, see .chart-hero. */
  hero?: boolean;
  /** Write every value next to its column. Suits up to a dozen columns. */
  values?: boolean;
  /** Line above the chart while nothing is pointed at. Without it the last column is named. */
  caption?: string;
  /** 1: up is good and green. -1: up is bad. 0: neither, so both sides wear the topic's colour. */
  good?: 1 | -1 | 0;
}

const FILL = { up: { 1: "bg-up", [-1]: "bg-down", 0: "bg-[var(--tone)]" }, down: { 1: "bg-down", [-1]: "bg-up", 0: "bg-[color-mix(in_srgb,var(--tone)_55%,var(--panel-2))]" } } as const;

/** Room for the numbers, in percent of the height. */
const PAD = 12;
const NARROW = 3;

/**
 * Columns up and down from zero. Plain markup, so it draws
 * at once. Pointing at a column or tapping it names it in the line above.
 */
export function ColumnChart({ columns, format, label, height = 200, hero = false, values = columns.length <= 12, caption, good = 1 }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  if (columns.length === 0) return null;
  const top = Math.max(0, ...columns.map((c) => c.value));
  const bottom = Math.min(0, ...columns.map((c) => c.value));
  const pad = values ? PAD : NARROW;
  const scale = (100 - pad * ((top > 0 ? 1 : 0) + (bottom < 0 ? 1 : 0))) / (top - bottom || 1);
  const zero = (top > 0 ? pad : 0) + top * scale;
  // With a name under every column it stands in the middle, like the column. A few names among many start where their column starts.
  const tickPlace = columns.every((c) => c.tick) ? "inset-x-0 text-center" : "left-0";
  const active = columns.find((c) => c.id === picked) ?? (caption ? undefined : columns[columns.length - 1]);

  return (
    <figure>
      <figcaption className={caption ? "mb-1.5 truncate text-xs" : "mb-2 text-[13px]"}>
        <span className="text-muted">{active?.label ?? caption}</span> {active && <span className="font-semibold tabular-nums">{format(active.value)}</span>}
      </figcaption>
      <div aria-hidden className={`relative flex gap-[2px] sm:gap-1 ${hero ? "chart-hero" : ""}`} style={hero ? undefined : { height }} onPointerLeave={() => setPicked(null)}>
        <span className="absolute inset-x-0 h-px bg-faint/60" style={{ top: `${zero}%` }} />
        {columns.map((c) => {
          const up = c.value >= 0;
          const size = Math.abs(c.value) * scale;
          const chosen = c.id === active?.id;
          return (
            <span key={c.id} onPointerEnter={() => setPicked(c.id)} onPointerDown={() => setPicked(c.id)} className="relative h-full min-w-0 flex-1">
              <span
                className={`absolute inset-x-0 mx-auto max-w-10 transition-opacity ${up ? "rounded-t" : "rounded-b"} ${FILL[up ? "up" : "down"][good]} ${picked && !chosen ? "opacity-45" : ""}`}
                style={up ? { bottom: `${100 - zero}%`, height: `max(2px, ${size}%)` } : { top: `${zero}%`, height: `max(2px, ${size}%)` }}
              />
              {values && (
                <span
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] leading-none tabular-nums ${chosen ? "font-semibold text-text" : `text-muted ${columns.length > 6 ? "max-sm:hidden" : ""}`}`}
                  style={up ? { bottom: `calc(${100 - zero + size}% + 4px)` } : { top: `calc(${zero + size}% + 4px)` }}
                >
                  {format(c.value)}
                </span>
              )}
            </span>
          );
        })}
      </div>
      {columns.some((c) => c.tick) && (
        <div aria-hidden className="mt-1.5 flex gap-[2px] text-[11px] text-faint sm:gap-1">
          {columns.map((c) => <span key={c.id} className="relative h-4 min-w-0 flex-1"><span className={`absolute whitespace-nowrap ${tickPlace}`}>{c.tick}</span></span>)}
        </div>
      )}
      {/* A table keeps its own width even when hidden, so a box around it is what gets hidden. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <tbody>{columns.map((c) => <tr key={c.id}><th scope="row">{c.label}</th><td>{format(c.value)}</td></tr>)}</tbody>
        </table>
      </div>
    </figure>
  );
}

export interface SignedBar {
  id: string;
  label: string;
  value: number;
  text: string;
  detail?: string;
}

/** Names on the left, bars left and right of one zero line, values on the right. The largest comes first. */
export function SignedBars({ items, label, sort = true }: { items: SignedBar[]; label: string; sort?: boolean }) {
  const rows = sort ? [...items].sort((a, b) => b.value - a.value) : items;
  const top = Math.max(0, ...rows.map((r) => r.value));
  const bottom = Math.min(0, ...rows.map((r) => r.value));
  const range = top - bottom || 1;
  const zero = (-bottom / range) * 100;
  return (
    <ul aria-label={label} className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.id} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.5rem] items-center sm:grid-cols-[minmax(7.5rem,28%)_minmax(0,1fr)_3.5rem] gap-3 text-[13px]" title={r.detail}>
          <span className="truncate">{r.label}</span>
          <span aria-hidden className="relative h-4">
            <span className="absolute inset-y-[-3px] w-px bg-faint/60" style={{ left: `${zero}%` }} />
            <span
              className={`absolute inset-y-0.5 ${r.value >= 0 ? "rounded-r bg-up" : "rounded-l bg-down"}`}
              style={{ left: `${r.value >= 0 ? zero : zero - (Math.abs(r.value) / range) * 100}%`, width: `max(2px, ${(Math.abs(r.value) / range) * 100}%)` }}
            />
          </span>
          <span className="text-right font-medium tabular-nums">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}
