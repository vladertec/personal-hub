import { inkName, type LineInk } from "./inks";

type Theme = "dark" | "light";

/**
 * Eight line colours per theme, in fixed order. Checked for colour-blind
 * separation between neighbours, for lightness and for contrast against the
 * panel each theme uses. Change them only together with that check. A ninth line
 * never reuses a colour: the chart asks the reader to switch another line off.
 */
const SERIES: Record<Theme, string[]> = {
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
};

export function seriesColors(theme: Theme): string[] {
  return SERIES[theme];
}

export function chartPalette(theme: Theme) {
  return theme === "dark"
    ? { text: "#e7eef8", muted: "#93a4c0", grid: "#1f2b40", axis: "#3d5170", panel: "#111a2b", tooltipBg: "#182338", border: "#2a3b56", up: "#3dcc84", down: "#f07178" }
    : { text: "#17191d", muted: "#5d6370", grid: "#eceef2", axis: "#c9cdd5", panel: "#ffffff", tooltipBg: "#ffffff", border: "#e1e4ea", up: "#147642", down: "#bd2f28" };
}

/** A colour of globals.css as a plain value, because a canvas cannot read CSS variables. */
const cssColor = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const toneColor = (tone: string) => cssColor(`--tone-${tone}`);
export const inkColor = (ink: LineInk) => cssColor(inkName(ink));

/** The light shade under a line that stands alone: it starts faint and ends in nothing, so the line stays the sharpest thing in the chart. */
export const areaUnder = (color: string) => ({ type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: `${color}29` }, { offset: 1, color: `${color}00` }] });

/** The thin line under the pointer. It lies below the series, so the marker on the line stays whole. */
export const pointerLine = (theme: Theme) => ({ type: "line" as const, z: 1, lineStyle: { color: chartPalette(theme).axis, type: "solid" as const, width: 1 }, label: { show: false } });

/** Shared tooltip chrome so every chart uses the same radius, type size, and border. */
export function tooltipBase(theme: Theme) {
  const p = chartPalette(theme);
  return {
    backgroundColor: p.tooltipBg,
    borderColor: p.border,
    borderWidth: 1,
    padding: [8, 10] as [number, number],
    confine: true,
    textStyle: { color: p.text, fontSize: 12, fontFamily: "inherit" },
    extraCssText: "border-radius:8px;box-shadow:none;max-width:min(340px,80vw);white-space:normal;",
  };
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

/** One line of a tooltip: the colour of the series, its name and its value. */
export const tooltipRow = (color: string, name: string, value: string): string =>
  `<div style="display:flex;gap:8px;align-items:baseline;margin-top:3px"><span style="flex:none;width:10px;height:3px;border-radius:2px;background:${color};align-self:center"></span><span style="flex:1">${escapeHtml(name)}</span><span style="font-variant-numeric:tabular-nums;font-weight:600">${escapeHtml(value)}</span></div>`;
