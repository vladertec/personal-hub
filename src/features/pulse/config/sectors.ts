import type { IconName } from "@/components/icons";
import type { Tone } from "@/components/tones";
import type { L10n } from "@/lib/types";

/** The parts of the world the hub gives a verdict on. Each has a page in World Statistics; crypto has its own tab. */
export type SectorId = "technology" | "markets" | "economy" | "jobs" | "prices" | "risk" | "trade" | "geopolitics" | "luxury" | "crypto";

/**
 * level     the value itself
 * yoy       change over a year, for things that grow for decades
 * drawdown  percent below the highest value of the last year
 * target    distance from the best value: too high and too low are both bad
 */
export type MemberReading = "level" | "yoy" | "drawdown" | "target";

export interface Member {
  series: string;
  read: MemberReading;
  /** 1: higher is healthier. -1: lower is healthier. */
  good: 1 | -1;
  target?: number;
}

export interface Sector {
  id: SectorId;
  tone: Tone;
  icon: IconName;
  emoji: string;
  title: L10n;
  /** One word, for a tile on a phone. */
  short: L10n;
  href: string;
  /** Which words describe a high and a low score. */
  words: "health" | "calm";
  members: Member[];
  /** Numbers shown on the overview card. */
  highlights: string[];
}

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });
const up = (series: string, read: MemberReading = "level"): Member => ({ series, read, good: 1 });
const down = (series: string, read: MemberReading = "level"): Member => ({ series, read, good: -1 });
const near = (series: string, target: number): Member => ({ series, read: "target", good: -1, target });

export const SECTORS: Sector[] = [
  {
    id: "technology", tone: "technology", icon: "ai", emoji: "🤖", words: "health", href: "/world-statistics/technology",
    title: t("AI and technology", "ШІ та технології", "ИИ и технологии"), short: t("AI", "ШІ", "ИИ"),
    members: [up("market.semis", "yoy"), up("market.semis", "drawdown"), up("software_jobs.us"), up("korea_exports.world"), up("capital_goods.us")],
    highlights: ["ai_capability.world", "market.semis", "software_jobs.us"],
  },
  {
    id: "markets", tone: "markets", icon: "markets", emoji: "📈", words: "health", href: "/world-statistics/markets",
    title: t("Markets", "Ринки", "Рынки"), short: t("Markets", "Ринки", "Рынки"),
    members: [up("market.sp500", "yoy"), up("market.sp500", "drawdown"), up("drawdown.eu"), up("drawdown.world"), down("vix.us")],
    highlights: ["market.sp500", "market_mood.us", "vix.us"],
  },
  {
    id: "economy", tone: "economy", icon: "economy", emoji: "🏭", words: "health", href: "/world-statistics/economy",
    title: t("Economy", "Економіка", "Экономика"), short: t("Economy", "Економіка", "Экономика"),
    members: [
      up("cli.world"), up("cli.us"), up("cli.cn"), up("sentiment.eu"), up("growth_now.us"), up("industrial_production.us"), up("industrial_production.eu"),
      up("retail_sales.us"), up("housing_starts.us", "yoy"), up("consumer_confidence.us"), up("consumer_confidence.eu"), up("news_mood.us"),
    ],
    highlights: ["cli.world", "growth_now.us", "sentiment.eu"],
  },
  {
    id: "jobs", tone: "jobs", icon: "labor", emoji: "👷", words: "health", href: "/world-statistics/jobs",
    title: t("Jobs", "Робота", "Работа"), short: t("Jobs", "Робота", "Работа"),
    members: [down("unemployment.us"), down("unemployment.eu"), down("unemployment.se"), down("jobless_claims.us"), up("job_openings.us"), up("temp_help.us", "yoy")],
    highlights: ["unemployment.us", "unemployment.eu", "jobless_claims.us"],
  },
  {
    id: "prices", tone: "prices", icon: "inflation", emoji: "🛒", words: "calm", href: "/world-statistics/prices",
    title: t("Prices and rates", "Ціни та ставки", "Цены и ставки"), short: t("Prices", "Ціни", "Цены"),
    members: [near("cpi.us", 2), near("cpi.eu", 2), near("cpi.se", 2), near("inflation_expectations.us", 2), down("ffpi.world", "yoy"), down("natural_gas.eu", "yoy"), down("mortgage_rate.us")],
    highlights: ["cpi.us", "cpi.eu", "mortgage_rate.us"],
  },
  {
    id: "risk", tone: "risk", icon: "recession", emoji: "🌦️", words: "calm", href: "/world-statistics/risk",
    title: t("Recession and debt risk", "Ризик рецесії та боргів", "Риск рецессии и долгов"), short: t("Risks", "Ризики", "Риски"),
    members: [down("recession_outlook.us"), down("credit_spreads.us.1"), down("lending_standards.us"), down("financial_stress.us"), down("financial_stress.eu"), down("card_delinquency.us")],
    highlights: ["recession_outlook.us", "credit_spreads.us.1", "card_delinquency.us"],
  },
  {
    id: "trade", tone: "trade", icon: "trade", emoji: "🚢", words: "health", href: "/world-statistics/trade",
    title: t("Trade, energy and food", "Торгівля, енергія та їжа", "Торговля, энергия и еда"), short: t("Trade", "Торгівля", "Торговля"),
    members: [down("gscpi.world"), up("korea_exports.world"), up("chokepoints.world"), up("chokepoints.world.1"), up("chokepoints.world.2"), up("copper_london.world", "yoy"), up("electricity_demand.world")],
    highlights: ["oil.world", "chokepoints.world", "ffpi.world"],
  },
  {
    id: "geopolitics", tone: "geopolitics", icon: "geopolitics", emoji: "🕊️", words: "calm", href: "/world-statistics/geopolitics",
    title: t("Geopolitics", "Геополітика", "Геополитика"), short: t("Politics", "Політика", "Политика"),
    members: [down("gpr_daily.world.1"), down("gpr_daily.world.2"), down("epu.world"), down("trade_policy.us")],
    highlights: ["gpr_daily.world", "trade_policy.us", "epu.world"],
  },
  {
    id: "luxury", tone: "luxury", icon: "luxury", emoji: "💎", words: "health", href: "/world-statistics/luxury",
    title: t("Luxury market", "Ринок розкоші", "Рынок роскоши"), short: t("Luxury", "Розкіш", "Роскошь"),
    members: [up("luxury_sales.world"), up("luxury_shares.world", "yoy"), up("luxury_shares.world", "drawdown"), up("luxury_interest.world")],
    highlights: ["luxury_sales.world", "bag_prices.world", "luxury_shares.world"],
  },
  {
    id: "crypto", tone: "crypto", icon: "bitcoin", emoji: "🪙", words: "health", href: "/crypto-intelligence/overview",
    title: t("Crypto", "Криптовалюти", "Криптовалюты"), short: t("Crypto", "Крипто", "Крипто"),
    members: [up("crypto.btc", "yoy"), up("crypto.btc", "drawdown"), up("crypto.eth", "yoy"), up("crypto.stablecoins", "yoy"), up("crypto.tvl", "yoy")],
    highlights: ["crypto.btc", "crypto.eth", "crypto.stablecoins"],
  },
];

/** Short names of highlights that are not in the list of indicators. */
export const HIGHLIGHT_NAMES: Record<string, L10n> = {
  "ai_capability.world": t("Best AI model, score", "Найкраща модель ШІ, оцінка", "Лучшая модель ИИ, оценка"),
  "gpr_daily.world": t("Geopolitical tension", "Геополітична напруга", "Геополитическая напряжённость"),
  "luxury_sales.world": t("Luxury sales, y/y", "Продажі розкоші, р/р", "Продажи роскоши, г/г"),
  "bag_prices.world": t("Luxury bag prices", "Ціни на люксові сумки", "Цены на люксовые сумки"),
  "luxury_shares.world": t("Luxury shares", "Акції розкоші", "Акции роскоши"),
  "luxury_interest.world": t("Interest in luxury brands", "Інтерес до люксових брендів", "Интерес к люксовым брендам"),
  "drawdown.eu": t("Euro area shares, below record", "Акції єврозони, нижче рекорду", "Акции еврозоны, ниже рекорда"),
  "drawdown.world": t("World shares, below record", "Акції світу, нижче рекорду", "Акции мира, ниже рекорда"),
};

export const getSector = (id: string): Sector | undefined => SECTORS.find((s) => s.id === id);

/** Every series the verdicts and cards need. */
export const PULSE_SERIES = [...new Set(SECTORS.flatMap((s) => [...s.members.map((m) => m.series), ...s.highlights]))];
