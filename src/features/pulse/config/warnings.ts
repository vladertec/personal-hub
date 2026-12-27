import type { L10n } from "@/lib/types";
import type { SectorId } from "./sectors";

/**
 * value     the reading itself
 * yoy       change over a year
 * drawdown  percent below the highest value of the last year
 * rank      place among the ten years before, 0 to 100
 */
export type Reading = "value" | "yoy" | "drawdown" | "rank";

export interface WarningRule {
  id: string;
  sector: SectorId;
  series: string;
  read: Reading;
  op: "above" | "below";
  threshold: number;
  title: L10n;
}

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

/** Every rule describes strain, so an active rule always points the same way. */
export const WARNING_RULES: WarningRule[] = [
  {
    id: "cli-world", sector: "economy", series: "cli.world", read: "value", op: "below", threshold: 100,
    // The OECD scales the index so that 100 is the long-term trend.
    title: t("G20 leading indicator is below trend", "Випереджальний індикатор G20 нижче тренду", "Опережающий индикатор G20 ниже тренда"),
  },
  {
    id: "cli-us", sector: "economy", series: "cli.us", read: "value", op: "below", threshold: 100,
    // The OECD scales the index so that 100 is the long-term trend.
    title: t("US leading indicator is below trend", "Випереджальний індикатор США нижче тренду", "Опережающий индикатор США ниже тренда"),
  },
  {
    id: "sentiment-eu", sector: "economy", series: "sentiment.eu", read: "value", op: "below", threshold: 100,
    // The European Commission scales the index so that 100 is the long-term average.
    title: t("EU sentiment is below its average", "Настрої в ЄС нижчі за середні", "Настроения в ЕС ниже среднего"),
  },
  {
    id: "capital-goods", sector: "economy", series: "capital_goods.us", read: "value", op: "below", threshold: 0,
    // Below zero means orders are shrinking.
    title: t("US companies order less equipment than a year ago", "Компанії США замовляють менше обладнання, ніж рік тому", "Компании США заказывают меньше оборудования, чем год назад"),
  },

  {
    id: "sahm", sector: "jobs", series: "sahm.us", read: "value", op: "above", threshold: 0.5,
    // Claudia Sahm's published threshold: unemployment 0.5 points above its low of the last year.
    title: t("Sahm rule is triggered", "Правило Сам спрацювало", "Правило Сам сработало"),
  },
  {
    id: "claims", sector: "jobs", series: "jobless_claims.us", read: "yoy", op: "above", threshold: 15,
    // Chosen to ignore normal weekly noise.
    title: t("US jobless claims are up over 15% on the year", "Заявки з безробіття у США зросли більш ніж на 15% за рік", "Заявки по безработице в США выросли более чем на 15% за год"),
  },
  {
    id: "temp-help", sector: "jobs", series: "temp_help.us", read: "yoy", op: "below", threshold: 0,
    // Temporary staff are usually cut before permanent ones.
    title: t("US firms are cutting temporary staff", "Фірми США скорочують тимчасових працівників", "Фирмы США сокращают временных работников"),
  },

  {
    id: "curve", sector: "risk", series: "yield_curve.us.1", read: "value", op: "below", threshold: 0,
    // Three-month bills pay more than ten-year bonds. It came before most US recessions, by 6 to 24 months.
    title: t("US yield curve is inverted", "Крива дохідності США інвертована", "Кривая доходности США инвертирована"),
  },
  {
    id: "recession-odds", sector: "risk", series: "recession_outlook.us", read: "value", op: "above", threshold: 30,
    // The New York Fed's model reached about this level before past recessions, and once in 2023 without one.
    title: t("US recession odds are above 30%", "Імовірність рецесії у США понад 30%", "Вероятность рецессии в США выше 30%"),
  },
  {
    id: "baa", sector: "risk", series: "credit_spreads.us.1", read: "rank", op: "above", threshold: 80,
    // Higher than on 80% of dates in the ten years before.
    title: t("US corporate borrowing premium is high", "Премія за позики компаній США висока", "Премия за займы компаний США высокая"),
  },
  {
    id: "lending", sector: "risk", series: "lending_standards.us", read: "value", op: "above", threshold: 20,
    // At least 20% more banks tighten than ease.
    title: t("US banks are tightening loans", "Банки США посилюють умови позик", "Банки США ужесточают условия займов"),
  },
  {
    id: "nfci", sector: "risk", series: "financial_stress.us", read: "value", op: "above", threshold: 0,
    // The Chicago Fed scales the index so that zero is the average since 1971.
    title: t("US financial conditions are tighter than average", "Фінансові умови у США жорсткіші за середні", "Финансовые условия в США жёстче средних"),
  },
  {
    id: "ciss", sector: "risk", series: "financial_stress.eu", read: "rank", op: "above", threshold: 80,
    // Higher than on 80% of dates in the ten years before.
    title: t("Euro area systemic stress is high", "Системний стрес у єврозоні високий", "Системный стресс в еврозоне высокий"),
  },
  {
    id: "vix", sector: "markets", series: "vix.us", read: "value", op: "above", threshold: 25,
    // VIX of 25 means expected daily moves of about 1.6%.
    title: t("US share options price in large swings", "Опціони на акції США закладають великі коливання", "Опционы на акции США закладывают большие колебания"),
  },

  {
    id: "cpi-us", sector: "prices", series: "cpi.us", read: "value", op: "above", threshold: 3,
    // One point above the 2% goal of the central bank.
    title: t("US inflation is above 3%", "Інфляція у США вища за 3%", "Инфляция в США выше 3%"),
  },
  {
    id: "cpi-eu", sector: "prices", series: "cpi.eu", read: "value", op: "above", threshold: 3,
    // One point above the 2% goal of the central bank.
    title: t("EU inflation is above 3%", "Інфляція в ЄС вища за 3%", "Инфляция в ЕС выше 3%"),
  },
  {
    id: "oil", sector: "prices", series: "oil.world", read: "yoy", op: "above", threshold: 30,
    // Large enough to reach transport and food prices.
    title: t("Oil costs over 30% more than a year ago", "Нафта більш ніж на 30% дорожча, ніж рік тому", "Нефть более чем на 30% дороже, чем год назад"),
  },
  {
    id: "food", sector: "prices", series: "ffpi.world", read: "yoy", op: "above", threshold: 10,
    // Poorer importing countries feel this first.
    title: t("World food prices are up over 10% on the year", "Світові ціни на їжу зросли більш ніж на 10% за рік", "Мировые цены на еду выросли более чем на 10% за год"),
  },

  {
    id: "gscpi", sector: "trade", series: "gscpi.world", read: "value", op: "above", threshold: 1,
    // One standard deviation above the average since 1998.
    title: t("Supply chains are under pressure", "Ланцюги постачання під тиском", "Цепочки поставок под давлением"),
  },
  {
    id: "korea", sector: "trade", series: "korea_exports.world", read: "value", op: "below", threshold: 0,
    // Korea reports first and sells parts to the whole world.
    title: t("South Korean exports are falling", "Експорт Південної Кореї падає", "Экспорт Южной Кореи падает"),
  },
  {
    id: "suez", sector: "trade", series: "chokepoints.world", read: "yoy", op: "below", threshold: -20,
    // Ships that avoid Suez sail about ten days longer around Africa.
    title: t("Suez traffic is down over 20% on the year", "Рух через Суец упав більш ніж на 20% за рік", "Движение через Суэц упало более чем на 20% за год"),
  },
  {
    id: "hormuz", sector: "trade", series: "chokepoints.world.2", read: "yoy", op: "below", threshold: -20,
    // A large share of the world's seaborne oil passes here. Ships that hide their position are not counted.
    title: t("Hormuz traffic is down over 20% on the year", "Рух через Ормуз упав більш ніж на 20% за рік", "Движение через Ормуз упало более чем на 20% за год"),
  },

  {
    id: "threats", sector: "geopolitics", series: "gpr_daily.world.1", read: "rank", op: "above", threshold: 90,
    // Higher than on 90% of dates in the ten years before.
    title: t("Newspapers report unusually many threats", "Газети пишуть про незвично багато загроз", "Газеты пишут о необычно большом числе угроз"),
  },
  {
    id: "acts", sector: "geopolitics", series: "gpr_daily.world.2", read: "rank", op: "above", threshold: 90,
    // Higher than on 90% of dates in the ten years before.
    title: t("Newspapers report unusually many attacks", "Газети пишуть про незвично багато атак", "Газеты пишут о необычно большом числе атак"),
  },
  {
    id: "epu", sector: "geopolitics", series: "epu.world", read: "rank", op: "above", threshold: 90,
    // Higher than in 90% of months in the ten years before.
    title: t("Economic policy is unusually uncertain", "Економічна політика незвично невизначена", "Экономическая политика необычно неопределённа"),
  },
  {
    id: "tpu", sector: "geopolitics", series: "trade_policy.us", read: "rank", op: "above", threshold: 90,
    // Higher than in 90% of months in the ten years before.
    title: t("Tariffs and trade rules are unusually uncertain", "Мита й правила торгівлі незвично невизначені", "Пошлины и правила торговли необычно неопределённы"),
  },

  {
    id: "sp500", sector: "markets", series: "market.sp500", read: "drawdown", op: "below", threshold: -10,
    // Market convention: 10% below the high of the last year.
    title: t("US shares are in a correction", "Акції США у корекції", "Акции США в коррекции"),
  },
  {
    id: "semis", sector: "technology", series: "market.semis", read: "drawdown", op: "below", threshold: -20,
    // Market convention: 20% below the high of the last year.
    title: t("Chip shares are in a bear market", "Акції виробників чипів у ведмежому ринку", "Акции производителей чипов в медвежьем рынке"),
  },
  {
    id: "btc", sector: "crypto", series: "crypto.btc", read: "drawdown", op: "below", threshold: -30,
    // Smaller falls are routine for Bitcoin.
    title: t("Bitcoin is over 30% below its yearly high", "Bitcoin більш ніж на 30% нижче за річний максимум", "Bitcoin более чем на 30% ниже годового максимума"),
  },
  {
    id: "stablecoins", sector: "crypto", series: "crypto.stablecoins", read: "yoy", op: "below", threshold: 0,
    // Below zero means less dollar liquidity inside crypto than a year ago.
    title: t("Money is leaving stablecoins", "Гроші виходять зі стейблкоїнів", "Деньги уходят из стейблкоинов"),
  },
];
