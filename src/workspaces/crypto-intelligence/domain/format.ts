import type { Lang } from "@/lib/types";

const LOCALES: Record<Lang, string> = { en: "en-GB", uk: "uk-UA", ru: "ru-RU" };

export function fmtPx(v: number | null | undefined, lang: Lang): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const digits = v >= 1000 ? 0 : v >= 1 ? 2 : v >= 0.01 ? 4 : 6;
  return `$${new Intl.NumberFormat(LOCALES[lang], { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)}`;
}
