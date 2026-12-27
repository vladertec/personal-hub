import { fmtDate } from "@/lib/format";
import type { L10n, Lang } from "@/lib/types";
import type { Note } from "./types";

const NOTES: Record<string, L10n> = {
  partial: {
    en: "{name} does not cover the whole window. The series starts {date}.",
    uk: "{name} не покриває все вікно. Ряд починається {date}.",
    ru: "{name} не покрывает всё окно. Ряд начинается {date}.",
  },
  binanceFallback: {
    en: "Binance was unreachable. Prices come from CoinGecko.",
    uk: "Binance недоступний. Ціни надходять із CoinGecko.",
    ru: "Binance недоступен. Цены поступают из CoinGecko.",
  },
  snapshotFallback: {
    en: "CoinGecko was unreachable. Prices come from Binance, without market cap and record highs.",
    uk: "CoinGecko недоступний. Ціни надходять із Binance, без капіталізації та історичних максимумів.",
    ru: "CoinGecko недоступен. Цены поступают из Binance, без капитализации и исторических максимумов.",
  },
  dailyLag: {
    en: "Daily history is behind. The last close on file is {date}.",
    uk: "Денна історія відстає. Останнє закриття у файлі — {date}.",
    ru: "Дневная история отстаёт. Последнее закрытие в файле — {date}.",
  },
  globalPartial: {
    en: "This window starts later than you asked. The public whole-market history begins {date}.",
    uk: "Це вікно починається пізніше, ніж ви просили. Публічна історія всього ринку починається {date}.",
    ru: "Это окно начинается позже, чем вы просили. Публичная история всего рынка начинается {date}.",
  },
};

export function fearBand(value: number): L10n {
  if (value <= 24) return { en: "Extreme fear", uk: "Крайній страх", ru: "Крайний страх" };
  if (value <= 46) return { en: "Fear", uk: "Страх", ru: "Страх" };
  if (value <= 54) return { en: "Neutral", uk: "Нейтрально", ru: "Нейтрально" };
  if (value <= 74) return { en: "Greed", uk: "Жадібність", ru: "Жадность" };
  return { en: "Extreme greed", uk: "Крайня жадібність", ru: "Крайняя жадность" };
}

export function formatNote(note: Note, lang: Lang): string {
  const row = NOTES[note.id];
  if (!row) return note.id;
  let text = row[lang] || row.en;
  for (const [key, value] of Object.entries(note.vars ?? {})) {
    const shown = /^\d{4}-\d{2}-\d{2}/.test(value) ? fmtDate(value.slice(0, 10), "D", lang) : value;
    text = text.split(`{${key}}`).join(shown);
  }
  return text;
}
