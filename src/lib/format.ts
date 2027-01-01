import type { Frequency, Lang, PeriodId } from "./types";

const LOCALES: Record<Lang, string> = { en: "en-GB", uk: "uk-UA", ru: "ru-RU" };
/** Short forms of en-GB differ between browsers and Node (1.8tn, 1.8T); those of en-US do not. */
const COMPACT: Record<Lang, string> = { ...LOCALES, en: "en-US" };

/** A real minus sign is as wide as a digit and does not break across lines. */
const minus = (text: string) => text.replace("-", "\u2212");

export function fmtNumber(v: number | null | undefined, digits = 2, lang: Lang = "en"): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  const d = abs >= 1000 ? 0 : abs >= 100 ? 1 : digits;
  return minus(new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: d, minimumFractionDigits: d }).format(v));
}

/** 1.8T, 38.88B: a large number at up to four digits. */
export function fmtCompact(v: number | null | undefined, lang: Lang = "en"): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return minus(new Intl.NumberFormat(COMPACT[lang], { notation: "compact", maximumSignificantDigits: 4 }).format(v));
}

export function fmtUsd(v: number | null | undefined, lang: Lang = "en"): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `${v < 0 ? "\u2212" : ""}$${fmtCompact(Math.abs(v), lang)}`;
}

/**
 * One value for a card, a legend or a tooltip. Precision follows size, so a rate
 * keeps its decimals and a population does not show nine digits.
 */
export function fmtValue(v: number | null | undefined, lang: Lang = "en"): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  if (abs >= 1e5) return fmtCompact(v, lang);
  if (abs > 0 && abs < 0.1) return minus(new Intl.NumberFormat(LOCALES[lang], { maximumSignificantDigits: 2 }).format(v));
  return fmtNumber(v, 2, lang);
}

/** One value of a series. Conflicts or patents are counted whole, so 8 is written 8 and not 8.00. */
export function fmtReading(v: number, points: readonly (readonly [string, number])[], lang: Lang = "en"): string {
  const counted = Math.abs(v) < 1000 && Number.isInteger(v) && points.every(([, x]) => Number.isInteger(x));
  return counted ? minus(String(v)) : fmtValue(v, lang);
}

/** A number inside a sentence: about three digits, and none that say nothing (81, not 81.00). */
export function fmtShort(v: number | null | undefined, lang: Lang = "en"): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  if (abs >= 1e5 || (abs > 0 && abs < 0.1)) return fmtValue(v, lang);
  return minus(new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: abs >= 1000 ? 0 : abs >= 10 ? 1 : 2 }).format(v));
}

/**
 * One number of decimals for a whole table column: as many as the source gave, up to four.
 * Digits then line up, and 53.4 does not look less exact than 53.3891 next to it.
 */
export function columnFormat(values: number[], lang: Lang = "en"): (v: number) => string {
  const most = values.some((v) => Math.abs(v) >= 1000) ? 1 : 4;
  let digits = 0;
  for (const v of values) while (digits < most && Math.abs(v - Number(v.toFixed(digits))) > 1e-9 * Math.max(1, Math.abs(v))) digits++;
  const format = new Intl.NumberFormat(LOCALES[lang], { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return (v) => minus(format.format(v));
}

/** Tick labels with just enough decimals to tell neighbouring ticks apart, even when the chart halves the step. */
export function axisFormatter(min: number, max: number, lang: Lang = "en"): (v: number) => string {
  const largest = Math.max(Math.abs(min), Math.abs(max));
  const step = Math.max((max - min) / 5, largest * 1e-6, 1e-9);
  const compact = largest >= 1e5;
  const scale = !compact ? 1 : largest >= 1e12 ? 1e12 : largest >= 1e9 ? 1e9 : largest >= 1e6 ? 1e6 : 1e3;
  const digits = Math.min(4, Math.max(0, Math.ceil(-Math.log10(step / scale) - 0.3)));
  const format = new Intl.NumberFormat((compact ? COMPACT : LOCALES)[lang], { notation: compact ? "compact" : "standard", maximumFractionDigits: digits + 1 });
  return (v) => minus(format.format(Math.abs(v) < step * 1e-6 ? 0 : v));
}

export function fmtPct(v: number | null | undefined, lang: Lang = "en", signed = true): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const s = fmtNumber(v, Math.abs(v) >= 100 ? 0 : 1, lang);
  return `${signed && v > 0 ? "+" : ""}${s}%`;
}

/** Formats an observation date at the resolution of its frequency. Intraday values include a time. */
/** A count, or a share that needs no decimals. */
export function fmtWhole(v: number, lang: Lang = "en"): string {
  return fmtNumber(Math.round(v), 0, lang).replace(/[.,]0$/, "");
}

export function fmtDate(iso: string, freq: Frequency = "D", lang: Lang = "en"): string {
  if (iso.includes("T")) {
    return new Intl.DateTimeFormat(LOCALES[lang], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  }
  const d = new Date(`${iso}T00:00:00Z`);
  const loc = LOCALES[lang];
  if (freq === "A") return String(d.getUTCFullYear());
  if (freq === "Q") {
    const quarter = Math.floor(d.getUTCMonth() / 3);
    return lang === "en" ? `${d.getUTCFullYear()} Q${quarter + 1}` : `${["I", "II", "III", "IV"][quarter]} кв. ${d.getUTCFullYear()}`;
  }
  const text = new Intl.DateTimeFormat(loc, { ...(freq === "M" ? {} : { day: "numeric" }), month: "short", year: "numeric", timeZone: "UTC" }).format(d);
  // "2026 г." and "2026 р." end in a full stop, which doubles at the end of a sentence.
  return text.replace(/\s[гр]\.$/, "");
}

/** Labels under a time axis: the year at a year boundary, otherwise the month or the day. */
export function fmtTick(ms: number, intraday: boolean, lang: Lang = "en"): string {
  const d = new Date(ms);
  const loc = LOCALES[lang];
  if (intraday) {
    const midnight = d.getHours() === 0 && d.getMinutes() === 0;
    return new Intl.DateTimeFormat(loc, midnight ? { day: "numeric", month: "short" } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  }
  if (d.getUTCDate() === 1 && d.getUTCMonth() === 0) return String(d.getUTCFullYear());
  return new Intl.DateTimeFormat(loc, d.getUTCDate() === 1 ? { month: "short", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
}

/** 24-hour clock, used by the workspace refresh timestamp. */
export function fmtClock(at: number, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(at));
}

export function fmtDateTime(iso: string, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

/** "The source is down, this is from then", with the time of the last good download when it is known. */
export const staleText = (t: (key: "stale" | "staleSince", vars?: Record<string, string>) => string, lang: Lang, at?: string | null) => (at ? t("staleSince", { time: fmtDateTime(at, lang) }) : t("stale"));

/** Colour limit for return heatmaps: longer periods naturally have larger moves. */
const CHANGE_LIMIT: Record<PeriodId, number> = {
  "5m": 0.6, "30m": 1, "1h": 1.5, "3h": 2, "1d": 3, "3d": 5, "1w": 6,
  "1m": 8, "2m": 10, "3m": 15, "4m": 15, "6m": 20, "1y": 30, "5y": 100, "10y": 200, "20y": 300, max: 300,
};

function mix(a: string, b: string, t: number): string {
  const pa = a.match(/\w\w/g)!.map((h) => parseInt(h, 16));
  const pb = b.match(/\w\w/g)!.map((h) => parseInt(h, 16));
  return `#${pa.map((x, i) => Math.round(x + (pb[i] - x) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** Picks black or white so a label stays readable on a heatmap tile. */
export function inkOn(background: string): string {
  const hex = background.replace("#", "");
  const n = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  const y = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return y > 0.5 ? "#172018" : "#f7faf8";
}

export function changeColor(pct: number | null, period: PeriodId, theme: "dark" | "light"): string {
  const neutral = theme === "dark" ? "#243044" : "#d6d9df";
  if (pct === null) return theme === "dark" ? "#1a2436" : "#eceef1";
  const up = theme === "dark" ? "#1f9d5a" : "#2fae69";
  const down = theme === "dark" ? "#c8423b" : "#dc5a52";
  const t = Math.min(1, Math.abs(pct) / CHANGE_LIMIT[period]);
  // A gamma < 1 makes small moves visible without saturating large ones.
  return mix(neutral, pct >= 0 ? up : down, Math.pow(t, 0.7));
}
