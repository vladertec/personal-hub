"use client";

import { useState } from "react";

export interface RadarSeries {
  id: string;
  name: string;
  color: string;
  /** One value per axis, 0 to 100. Null where nothing is known. */
  values: (number | null)[];
  /** Values that rest on few tests are drawn hollow. */
  thin?: boolean[];
}

const W = 380;
const H = 300;
const R = 102;
const CX = W / 2;
const CY = H / 2;

const at = (axis: number, count: number, value: number) => {
  const angle = -Math.PI / 2 + (axis * 2 * Math.PI) / count;
  return [CX + Math.cos(angle) * R * (value / 100), CY + Math.sin(angle) * R * (value / 100)] as const;
};
const line = (points: (readonly [number, number])[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** Side by side strengths. The centre is zero, so the shapes do not exaggerate. A missing value leaves a gap. */
export function Radar({ axes, series, label, note }: { axes: { id: string; label: string }[]; series: RadarSeries[]; label: string; note?: (axis: string) => string }) {
  const [active, setActive] = useState<number | null>(null);
  const n = axes.length;
  return (
    <div data-chart role="img" aria-label={label} className="relative mx-auto w-full max-w-[30rem]" onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}>
      <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="block w-full" style={{ fontSize: 13 }}>
        {[25, 50, 75, 100].map((ring) => <path key={ring} d={`${line(axes.map((_, i) => at(i, n, ring)))}Z`} fill="none" stroke="var(--border)" strokeOpacity={ring === 100 ? 1 : 0.6} />)}
        {axes.map((a, i) => {
          const [x, y] = at(i, n, 100);
          return <line key={a.id} x1={CX} y1={CY} x2={x} y2={y} stroke="var(--border)" strokeOpacity={active === i ? 1 : 0.6} strokeWidth={active === i ? 2 : 1} />;
        })}
        {series.map((s) => {
          const whole = s.values.every((v) => v != null);
          const d = whole
            ? `${line(s.values.map((v, i) => at(i, n, v!)))}Z`
            : axes.map((_, i) => {
                const [a, b] = [s.values[i], s.values[(i + 1) % n]];
                return a == null || b == null ? "" : line([at(i, n, a), at((i + 1) % n, n, b)]);
              }).join("");
          return <path key={s.id} d={d} fill={whole && series.length === 1 ? s.color : "none"} fillOpacity={0.1} stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="plot-line" />;
        })}
        {series.flatMap((s) => s.values.map((v, i) => {
          if (v == null) return null;
          const [x, y] = at(i, n, v);
          return <circle key={`${s.id}-${i}`} cx={x} cy={y} r={active === i ? 5 : 4} fill={s.thin?.[i] ? "var(--panel)" : s.color} stroke={s.thin?.[i] ? s.color : "none"} strokeWidth={2} />;
        }))}
        {axes.map((a, i) => {
          const [x, y] = at(i, n, 116);
          const side = Math.abs(x - CX) < 8 ? "middle" : x > CX ? "start" : "end";
          return <text key={a.id} x={x} y={y + 4} textAnchor={side} fill={active === i ? "var(--text)" : "var(--muted)"} fontWeight={active === i ? 600 : 400}>{a.label}</text>;
        })}
        {axes.map((a, i) => {
          const [ax, ay] = at(i - 0.5, n, 170);
          const [bx, by] = at(i, n, 190);
          const [cx, cy] = at(i + 0.5, n, 170);
          return <path key={a.id} d={`M${CX} ${CY}L${ax} ${ay}L${bx} ${by}L${cx} ${cy}Z`} fill="transparent" onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />;
        })}
      </svg>
      {active != null && (
        <div className={`pointer-events-none absolute left-1/2 z-10 w-max max-w-[90%] -translate-x-1/2 rounded-lg border border-border bg-panel-2 px-2.5 py-2 text-xs ${at(active, n, 100)[1] > CY ? "top-1" : "bottom-1"}`}>
          <p className="font-semibold">{axes[active].label}</p>
          <ul className="mt-1 space-y-0.5">
            {[...series].sort((a, b) => (b.values[active] ?? -1) - (a.values[active] ?? -1)).map((s) => (
              <li key={s.id} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                <span className="flex-1 pr-3">{s.name}</span>
                <span className="font-semibold tabular-nums">{s.values[active] == null ? "—" : Math.round(s.values[active]!)}</span>
              </li>
            ))}
          </ul>
          {note && <p className="mt-1 text-muted">{note(axes[active].id)}</p>}
        </div>
      )}
    </div>
  );
}
