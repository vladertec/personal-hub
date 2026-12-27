import type { L10n } from "@/lib/types";

/** A series the warnings, the leading signs or the sector cards refer to by name. */
export interface Indicator {
  /** Name in the central registry. */
  id: string;
  name: L10n;
  /** How two periods are compared: a difference, or a percentage. */
  change: "diff" | "pct";
  /** 1: higher goes with a stronger economy or calmer markets. -1: higher goes with strain. 0: no general reading. */
  good: 1 | -1 | 0;
  /** Tends to turn before the wider economy. */
  leading?: boolean;
  /**
   * For leading series whose level is the signal, such as an inverted yield curve:
   * they count as good on the healthy side of this value, not when they rise.
   */
  neutral?: number;
}

const n = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

export const INDICATORS: Indicator[] = [
  { id: "cli.world", name: n("Leading indicator, G20", "Випереджальний індикатор, G20", "Опережающий индикатор, G20"), change: "diff", good: 1, leading: true },
  { id: "cli.us", name: n("Leading indicator, US", "Випереджальний індикатор, США", "Опережающий индикатор, США"), change: "diff", good: 1, leading: true },
  { id: "cli.cn", name: n("Leading indicator, China", "Випереджальний індикатор, Китай", "Опережающий индикатор, Китай"), change: "diff", good: 1, leading: true },
  { id: "sentiment.eu", name: n("Economic sentiment, EU", "Економічні настрої, ЄС", "Экономические настроения, ЕС"), change: "diff", good: 1, leading: true },
  { id: "capital_goods.us", name: n("Core capital goods orders, US, y/y", "Замовлення обладнання, США, р/р", "Заказы оборудования, США, г/г"), change: "diff", good: 1, leading: true },
  { id: "industrial_production.us", name: n("Industrial production, US, y/y", "Промислове виробництво, США, р/р", "Промышленное производство, США, г/г"), change: "diff", good: 1 },
  { id: "industrial_production.eu", name: n("Industrial production, EU, y/y", "Промислове виробництво, ЄС, р/р", "Промышленное производство, ЕС, г/г"), change: "diff", good: 1 },
  { id: "retail_sales.us", name: n("Retail sales, US, y/y", "Роздрібні продажі, США, р/р", "Розничные продажи, США, г/г"), change: "diff", good: 1 },
  { id: "housing_starts.us", name: n("Building permits, US", "Дозволи на будівництво, США", "Разрешения на строительство, США"), change: "pct", good: 1, leading: true },
  { id: "growth_now.us", name: n("Weekly economic index, US", "Тижневий економічний індекс, США", "Недельный экономический индекс, США"), change: "diff", good: 1 },
  { id: "news_mood.us", name: n("Tone of economic news, US", "Тон економічних новин, США", "Тон экономических новостей, США"), change: "diff", good: 1 },
  { id: "unemployment.us", name: n("Unemployment, US", "Безробіття, США", "Безработица, США"), change: "diff", good: -1 },
  { id: "unemployment.eu", name: n("Unemployment, EU", "Безробіття, ЄС", "Безработица, ЕС"), change: "diff", good: -1 },
  { id: "unemployment.se", name: n("Unemployment, Sweden", "Безробіття, Швеція", "Безработица, Швеция"), change: "diff", good: -1 },
  { id: "jobless_claims.us", name: n("Jobless claims, US", "Заявки з безробіття, США", "Заявки по безработице, США"), change: "pct", good: -1, leading: true },
  { id: "job_openings.us", name: n("Vacancy rate, US", "Рівень вакансій, США", "Уровень вакансий, США"), change: "diff", good: 1 },
  { id: "temp_help.us", name: n("Temporary jobs, US", "Тимчасова зайнятість, США", "Временная занятость, США"), change: "pct", good: 1, leading: true },
  { id: "software_jobs.us", name: n("Software job postings, US", "Вакансії розробників, США", "Вакансии разработчиков, США"), change: "pct", good: 1 },
  { id: "consumer_confidence.us", name: n("Consumer sentiment, US", "Настрої споживачів, США", "Настроения потребителей, США"), change: "diff", good: 1, leading: true },
  { id: "consumer_confidence.eu", name: n("Consumer confidence, EU", "Довіра споживачів, ЄС", "Доверие потребителей, ЕС"), change: "diff", good: 1 },
  { id: "card_delinquency.us", name: n("Card delinquency, US", "Прострочення за картками, США", "Просрочка по картам, США"), change: "diff", good: -1 },
  { id: "yield_curve.us.1", name: n("Yield curve 10y–3m, US", "Крива дохідності 10р–3м, США", "Кривая доходности 10л–3м, США"), change: "diff", good: 1, leading: true, neutral: 0 },
  { id: "credit_spreads.us.1", name: n("Premium on company debt, US", "Премія за борги компаній, США", "Премия за долги компаний, США"), change: "diff", good: -1, leading: true },
  { id: "lending_standards.us", name: n("Bank lending standards, US", "Умови кредитування, США", "Условия кредитования, США"), change: "diff", good: -1, leading: true, neutral: 0 },
  { id: "financial_stress.us", name: n("Financial conditions (NFCI), US", "Фінансові умови (NFCI), США", "Финансовые условия (NFCI), США"), change: "diff", good: -1 },
  { id: "financial_stress.eu", name: n("Systemic stress, euro area", "Системний стрес, єврозона", "Системный стресс, еврозона"), change: "diff", good: -1 },
  { id: "vix.us", name: n("VIX", "VIX", "VIX"), change: "pct", good: -1 },
  { id: "sahm.us", name: n("Sahm rule, US", "Правило Сам, США", "Правило Сам, США"), change: "diff", good: -1 },
  { id: "recession_outlook.us", name: n("Recession odds in a year, US", "Імовірність рецесії за рік, США", "Вероятность рецессии через год, США"), change: "diff", good: -1 },
  { id: "cpi.us", name: n("Inflation, US", "Інфляція, США", "Инфляция, США"), change: "diff", good: 0 },
  { id: "cpi.eu", name: n("Inflation, EU", "Інфляція, ЄС", "Инфляция, ЕС"), change: "diff", good: 0 },
  { id: "cpi.se", name: n("Inflation, Sweden", "Інфляція, Швеція", "Инфляция, Швеция"), change: "diff", good: 0 },
  { id: "inflation_expectations.us", name: n("Expected inflation, US 10y", "Очікувана інфляція, США 10р", "Ожидаемая инфляция, США 10л"), change: "diff", good: 0 },
  { id: "mortgage_rate.us", name: n("Mortgage rate, US", "Іпотечна ставка, США", "Ипотечная ставка, США"), change: "diff", good: -1 },
  { id: "oil.world", name: n("Brent crude oil", "Нафта Brent", "Нефть Brent"), change: "pct", good: 0 },
  { id: "natural_gas.eu", name: n("Natural gas, Europe", "Природний газ, Європа", "Природный газ, Европа"), change: "pct", good: -1 },
  { id: "copper_london.world", name: n("Copper", "Мідь", "Медь"), change: "pct", good: 1, leading: true },
  { id: "ffpi.world", name: n("Food prices, world", "Ціни на продовольство, світ", "Цены на продовольствие, мир"), change: "pct", good: -1 },
  { id: "gscpi.world", name: n("Supply chain pressure", "Тиск на ланцюги постачання", "Давление на цепочки поставок"), change: "diff", good: -1 },
  { id: "korea_exports.world", name: n("South Korean exports, y/y", "Експорт Південної Кореї, р/р", "Экспорт Южной Кореи, г/г"), change: "diff", good: 1, leading: true },
  { id: "chokepoints.world", name: n("Ships through Suez", "Судна через Суец", "Суда через Суэц"), change: "pct", good: 1 },
  { id: "chokepoints.world.1", name: n("Ships through Panama", "Судна через Панаму", "Суда через Панаму"), change: "pct", good: 1 },
  { id: "chokepoints.world.2", name: n("Ships through Hormuz", "Судна через Ормуз", "Суда через Ормуз"), change: "pct", good: 1 },
  { id: "gpr_daily.world.1", name: n("Geopolitical threats", "Геополітичні загрози", "Геополитические угрозы"), change: "pct", good: -1 },
  { id: "gpr_daily.world.2", name: n("Geopolitical acts", "Геополітичні дії", "Геополитические действия"), change: "pct", good: -1 },
  { id: "epu.world", name: n("Policy uncertainty, world", "Невизначеність політики, світ", "Неопределённость политики, мир"), change: "pct", good: -1 },
  { id: "trade_policy.us", name: n("Trade policy tension", "Напруга в торговельній політиці", "Напряжённость в торговой политике"), change: "pct", good: -1 },
  { id: "electricity_demand.world", name: n("Electricity demand, world, y/y", "Попит на електроенергію, світ, р/р", "Спрос на электроэнергию, мир, г/г"), change: "diff", good: 1 },
  { id: "market.sp500", name: n("S&P 500", "S&P 500", "S&P 500"), change: "pct", good: 1, leading: true },
  { id: "market.semis", name: n("Semiconductor shares", "Акції виробників чипів", "Акции производителей чипов"), change: "pct", good: 1 },
  { id: "luxury_shares.world", name: n("Luxury shares", "Акції розкоші", "Акции роскоши"), change: "pct", good: 1 },
  { id: "market_mood.us", name: n("Fear and greed, US shares", "Страх і жадібність, акції США", "Страх и жадность, акции США"), change: "diff", good: 0 },
  { id: "crypto.btc", name: n("Bitcoin", "Bitcoin", "Bitcoin"), change: "pct", good: 0 },
  { id: "crypto.eth", name: n("Ethereum", "Ethereum", "Ethereum"), change: "pct", good: 0 },
  { id: "crypto.stablecoins", name: n("Stablecoin supply", "Обсяг стейблкоїнів", "Объём стейблкоинов"), change: "pct", good: 0 },
  { id: "crypto.tvl", name: n("Value locked in DeFi", "Кошти в DeFi", "Средства в DeFi"), change: "pct", good: 0 },
];

const BY_ID = new Map(INDICATORS.map((i) => [i.id, i]));
export const getIndicator = (id: string): Indicator | undefined => BY_ID.get(id);
