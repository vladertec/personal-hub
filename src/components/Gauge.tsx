/** Five zones from the unhealthy to the healthy end. The needle and the word next to it carry the same message as the colour. */
const ZONES = ["var(--down)", "color-mix(in srgb, var(--down) 45%, var(--warn))", "var(--warn)", "color-mix(in srgb, var(--up) 55%, var(--warn))", "var(--up)"];
const GAP = 3;

const point = (degrees: number, radius: number) => {
  const a = ((180 - degrees) * Math.PI) / 180;
  return `${(50 + Math.cos(a) * radius).toFixed(2)},${(50 - Math.sin(a) * radius).toFixed(2)}`;
};

/** Half a dial, 0 to 100. Without a score the needle is missing, not parked in the middle. */
export function Gauge({ score, size = 96, label, zones = ZONES }: { score: number | null; size?: number; label?: string; zones?: string[] }) {
  const each = 180 / zones.length;
  const turn = score === null ? null : Math.min(100, Math.max(0, score)) * 1.8;
  return (
    <svg viewBox="0 0 100 56" width={size} height={size * 0.56} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="shrink-0">
      {zones.map((color, i) => {
        const from = i * each + (i === 0 ? 0 : GAP / 2);
        const to = (i + 1) * each - (i === zones.length - 1 ? 0 : GAP / 2);
        const on = turn !== null && turn >= i * each && (turn < (i + 1) * each || i === zones.length - 1);
        return <path key={i} d={`M${point(from, 43)}A43,43 0 0 1 ${point(to, 43)}`} fill="none" stroke={color} strokeWidth={on ? 11 : 8} opacity={on ? 1 : 0.35} />;
      })}
      {turn !== null && (
        <g className="transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `rotate(${turn - 90}deg)`, transformOrigin: "50px 50px" }}>
          <path d="M48.2,50 L50,17 L51.8,50 Z" fill="var(--text)" />
        </g>
      )}
      <circle cx="50" cy="50" r="4" fill={turn === null ? "var(--border)" : "var(--text)"} />
    </svg>
  );
}
