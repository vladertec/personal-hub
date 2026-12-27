import { fmtShort, fmtUsd } from "@/lib/format";
import type { Lang } from "@/lib/types";
import type { DictKey } from "@/shared/i18n";
import type { Translator } from "@/shared/i18n/translate";
import { getIndicator } from "../config/indicators";
import { HIGHLIGHT_NAMES, type Sector } from "../config/sectors";
import { levelOf, type Pulse } from "./pulse";

/** A signed number with a real minus sign. */
export function signed(value: number, lang: Lang): string {
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${fmtShort(Math.abs(value), lang)}`;
}

export const nameOf = (id: string, tr: Translator): string => tr.tl(HIGHLIGHT_NAMES[id] ?? getIndicator(id)?.name) || id;

/** The number alone, with the sign people expect next to it. The unit itself is written elsewhere. */
export function bareValue(value: number, unit: string, lang: Lang): string {
  if (unit === "USD") return fmtUsd(value, lang);
  const text = fmtShort(value, lang);
  if (unit.startsWith("USD")) return `$${text}`;
  if (unit.startsWith("%")) return `${text}%`;
  return unit.startsWith("°C") ? `${text} °C` : text;
}

/** One word for a score: how healthy, or how calm. */
export const levelText = (sector: Pick<Sector, "words">, score: number, tr: Translator): string => tr.t(`pulse.${sector.words}.${levelOf(score)}` as DictKey);

/** What the score means, without a formula. */
export function scoreText(sector: Pick<Sector, "words">, pulse: Pick<Pulse, "score" | "years">, tr: Translator): string {
  if (pulse.score === null) return tr.t("pulse.tooLittle");
  return tr.t(sector.words === "calm" ? "pulse.rankCalm" : "pulse.rankHealth", { n: pulse.score, years: pulse.years });
}
