import type { L10n, Lang, PeriodId } from "@/lib/types";
import type { Dict, DictKey } from "./index";

export interface Translator {
  lang: Lang;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  /** Text that is stored in all three languages. */
  tl: (text: L10n | undefined) => string;
  tp: (period: PeriodId) => string;
  /** Labels, units and places that series carry in English. Names stay as published. */
  ts: (text: string) => string;
}

/** A number that never arrived is shown as a dash, not as the word "undefined". */
const written = (value: string | number | null | undefined): string => (value === undefined || value === null || Number.isNaN(value) ? "—" : String(value));

export function translator(lang: Lang, dict: Dict, series: Record<string, string> = {}): Translator {
  const t: Translator["t"] = (key, vars) => {
    const entry = dict[key];
    let text = typeof entry === "string" ? entry : key;
    for (const [name, value] of Object.entries(vars ?? {})) text = text.replaceAll(`{${name}}`, written(value));
    return text;
  };
  return { lang, t, tl: (text) => (text ? text[lang] || text.en : ""), tp: (period) => t(`period.${period}` as DictKey), ts: (text) => series[text] ?? text };
}
