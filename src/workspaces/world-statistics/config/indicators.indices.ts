import type { SeriesSpec } from "@/lib/server/providers/specs";
import { fred, l, NA_WORLD, type IndicatorDef } from "./builders";

/** Research indices and gauges that sum up a whole topic in one number. */

const US = "United States";

const NEWS_US = l(
  "Built from US newspapers. No equivalent open index exists for this region.",
  "Побудовано на газетах США. Відкритого відповідника для цього регіону немає.",
  "Построено на газетах США. Открытого аналога для этого региона нет.",
);
const usOnly = { world: NEWS_US, cn: NEWS_US, eu: NEWS_US, se: NEWS_US, ua: NEWS_US };
const US_MODEL = l("This model covers the United States only.", "Ця модель охоплює лише США.", "Эта модель охватывает только США.");
const usModel = { world: US_MODEL, cn: US_MODEL, eu: US_MODEL, se: US_MODEL, ua: US_MODEL };

const mood = (part: Extract<SeriesSpec, { provider: "market_mood" }>["part"], label: string): SeriesSpec => ({
  provider: "market_mood", part, label, unit: "0 = fear, 100 = greed", freq: "D", geography: US, lag: 3,
});

const eci = (area: "world" | "us" | "cn", geography: string): SeriesSpec => ({
  provider: "epoch_ai", area, label: geography === "World" ? "Best model so far" : geography, unit: "capability score", freq: "M", geography, lag: 20,
});

const NO_EU = l(
  "The dataset has no EU-27 value, and an average for geographic Europe would be something else.",
  "Набір не має значення для ЄС-27, а середнє для географічної Європи — це інше.",
  "В наборе нет значения для ЕС-27, а среднее для географической Европы — это другое.",
);

const AI_NAMES = { world: ["AI companies", "World"], us: ["AI companies, US", US], cn: ["AI companies, China", "China"], eu: ["AI companies, Europe", "Europe"] } as const;
const aiIndex = (region: keyof typeof AI_NAMES): SeriesSpec => ({
  provider: "ai_index", region, label: AI_NAMES[region][0], unit: "index points", freq: "D", geography: AI_NAMES[region][1], lag: 3,
  note: "Calculated in this hub from a fixed list of companies, weighed by market value in dollars with a limit per company, reset every quarter. Today's companies and share counts are used for the past too, which makes the past look a little better.",
});

const shares = (symbol: string, label: string, geography: string, note?: string): SeriesSpec => ({ provider: "yahoo", symbol, label, unit: "index points", freq: "D", geography, note });
const WORLD_SHARES = { ...shares("ACWI", "World shares", "World", "Price in dollars of a large fund that follows the MSCI ACWI, about 2,500 companies in 47 countries. Dividends are not included."), unit: "USD" };
const EU_SHARES = shares("^STOXX", "STOXX Europe 600", "Europe", "Seventeen European countries, including the UK and Switzerland. Not an EU-27 statistic.");
const CN_SHARES = { ...shares("510300.SS", "CSI 300 fund", "China", "Price of a fund that follows the CSI 300. The index itself has no open history here."), unit: "CNY" };
const NO_UA_SHARES = l(
  "Shares hardly trade in Ukraine since 2022, so no index would say anything about them.",
  "Після 2022 року акції в Україні майже не торгуються, тож жоден індекс нічого про них не скаже.",
  "После 2022 года акции в Украине почти не торгуются, поэтому ни один индекс ничего о них не скажет.",
);

export const INDEX_INDICATORS: IndicatorDef[] = [
  {
    key: "ai_index",
    price: true,
    reference: "stock_index",
    title: l("AI companies together", "Компанії ШІ разом", "Компании ИИ вместе"),
    regions: { world: [aiIndex("world")], us: [aiIndex("us")], cn: [aiIndex("cn")], eu: [aiIndex("eu")] },
    unavailable: {
      se: l("Too few listed AI companies in Sweden for an index.", "У Швеції замало біржових компаній ШІ для індексу.", "В Швеции слишком мало биржевых компаний ИИ для индекса."),
      ua: l("No listed AI companies in Ukraine.", "В Україні немає біржових компаній ШІ.", "В Украине нет биржевых компаний ИИ."),
    },
    compare: [aiIndex("world"), aiIndex("us"), aiIndex("eu"), aiIndex("cn"), WORLD_SHARES],
  },
  {
    key: "stock_index",
    price: true,
    title: l("Stock market", "Фондовий ринок", "Фондовый рынок"),
    regions: { world: [WORLD_SHARES], us: [shares("^GSPC", "S&P 500", US)], eu: [EU_SHARES], cn: [CN_SHARES], se: [shares("^OMX", "OMX Stockholm 30", "Sweden")] },
    unavailable: { ua: NO_UA_SHARES },
    compare: [WORLD_SHARES, shares("^GSPC", "S&P 500", US), EU_SHARES, CN_SHARES, shares("^OMX", "OMX Stockholm 30", "Sweden")],
  },
  {
    key: "market_mood",
    baseline: 50,
    scale: { min: 0, max: 100, low: 25, high: 75 },
    title: l("Fear and greed", "Страх і жадібність", "Страх и жадность"),
    regions: { us: [mood("mood", "Market mood")] },
    unavailable: usModel,
    compare: [mood("momentum", "Share price momentum"), mood("calm", "Calm in options"), mood("credit", "Trust in borrowers"), mood("haven", "Shares over gold"), mood("appetite", "Chips over market")],
    compareTitle: l("what it is made of", "з чого складається", "из чего состоит"),
  },
  {
    key: "ai_capability",
    title: l("What the best AI can do", "Що вміє найкращий ШІ", "Что умеет лучший ИИ"),
    regions: { world: [eci("world", "World")], us: [eci("us", US)], cn: [eci("cn", "China")] },
    unavailable: { eu: NO_EU },
    compare: [eci("us", US), eci("cn", "China")],
  },
  {
    key: "growth_now",
    title: l("US growth right now", "Зростання США просто зараз", "Рост США прямо сейчас"),
    regions: {
      us: [
        fred("WEI", "Weekly Economic Index", "% y/y", "W", US, { lag: 7 }),
        fred("GDPNOW", "GDPNow, current quarter", "% (annualised)", "Q", US, { lag: 30, note: "The last point is an estimate of a quarter that is still running." }),
      ],
    },
    unavailable: usModel,
    baseline: 0,
  },
  {
    key: "recession_outlook",
    title: l("US recession odds, 12 months ahead", "Імовірність рецесії у США за 12 місяців", "Вероятность рецессии в США через 12 месяцев"),
    regions: { us: [{ provider: "nyfed_recession", label: "Recession probability", unit: "% chance", freq: "M", geography: US, lag: 10 }] },
    unavailable: usModel,
    baseline: 30,
  },
  {
    key: "trade_policy",
    title: l("Trade policy tension", "Напруга в торговельній політиці", "Напряжённость в торговой политике"),
    regions: { us: [{ provider: "tpu", label: "Trade Policy Uncertainty", unit: "index, 100 = 1% of articles", freq: "M", geography: US, lag: 10 }] },
    unavailable: usOnly,
  },
].map((def) => ({ ...def, unavailable: { ...("world" in def.regions ? {} : { world: NA_WORLD }), ...("unavailable" in def ? def.unavailable : {}) } })) as IndicatorDef[];
