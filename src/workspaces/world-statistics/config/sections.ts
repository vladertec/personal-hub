import type { IconName } from "@/components/icons";
import type { Tone } from "@/components/tones";
import type { L10n } from "@/lib/types";
import { METAL_KEYS } from "./indicators.metals";

export type SectionKind = "overview" | "market" | "indicators" | "metals" | "luxury";

export interface SectionDef {
  slug: string;
  kind: SectionKind;
  icon: IconName;
  emoji: string;
  tone: Tone;
  title: L10n;
  intro: L10n;
  /** Indicator keys, in display order. The first one opens by default. */
  indicators?: string[];
  /** Pages with a share-price map above the indicators. */
  universe?: "ai" | "markets";
}

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

export const SECTIONS: SectionDef[] = [
  {
    slug: "overview", kind: "overview", icon: "overview", emoji: "🌍", tone: "markets",
    title: t("World today", "Світ сьогодні", "Мир сегодня"),
    intro: t("Every part of the world at a glance: how it is doing and where it is heading.", "Усі сфери світу одним поглядом: стан кожної та куди вона рухається.", "Все сферы мира одним взглядом: состояние каждой и куда она движется."),
  },
  {
    slug: "technology", kind: "market", universe: "ai", icon: "ai", emoji: "🤖", tone: "technology",
    title: t("AI and technology", "ШІ та технології", "ИИ и технологии"),
    intro: t("How fast AI improves, who pays for it, and how the companies behind it are valued.", "Як швидко розвивається ШІ, хто за нього платить і скільки коштують компанії, що його створюють.", "Как быстро развивается ИИ, кто за него платит и сколько стоят компании, которые его создают."),
    indicators: ["ai_index", "ai_capability", "ai_investment", "ai_adoption", "ev_share"],
  },
  {
    slug: "markets", kind: "market", universe: "markets", icon: "markets", emoji: "📈", tone: "markets",
    title: t("Markets", "Ринки", "Рынки"),
    intro: t("What shares are doing, and whether investors are fearful or greedy.", "Що відбувається з акціями та чи бояться інвестори, чи жадібні.", "Что происходит с акциями и боятся ли инвесторы или жадничают."),
    indicators: ["stock_index", "market_mood", "vix", "drawdown", "dollar"],
  },
  {
    slug: "economy", kind: "indicators", icon: "economy", emoji: "🏭", tone: "economy",
    title: t("Economy", "Економіка", "Экономика"),
    intro: t("Is the economy growing, and what do early signals say about the next months?", "Чи зростає економіка і що кажуть ранні сигнали про наступні місяці?", "Растёт ли экономика и что говорят ранние сигналы о следующих месяцах?"),
    indicators: ["cli", "gdp_growth", "growth_now", "sentiment", "consumer_confidence"],
  },
  {
    slug: "jobs", kind: "indicators", icon: "labor", emoji: "👷", tone: "jobs",
    title: t("Jobs", "Робота", "Работа"),
    intro: t("How easy it is to find work, and whether employers are hiring or cutting.", "Наскільки легко знайти роботу та чи наймають роботодавці, чи скорочують.", "Насколько легко найти работу и нанимают ли работодатели или сокращают."),
    indicators: ["job_market", "software_jobs", "jobless_claims", "wages", "swedish_vacancies"],
  },
  {
    slug: "prices", kind: "indicators", icon: "inflation", emoji: "🛒", tone: "prices",
    title: t("Prices and rates", "Ціни та ставки", "Цены и ставки"),
    intro: t("What life, homes and loans cost, and what central banks are doing about it.", "Скільки коштують життя, житло й кредити та що з цим роблять центробанки.", "Сколько стоят жизнь, жильё и кредиты и что с этим делают центробанки."),
    indicators: ["cpi", "policy_rate", "real_house_prices", "mortgage_rate", "bond_yield", "inflation_expectations"],
  },
  {
    slug: "risk", kind: "indicators", icon: "recession", emoji: "🌦️", tone: "risk",
    title: t("Recession and debt risk", "Ризик рецесії та боргів", "Риск рецессии и долгов"),
    intro: t("Warning lights: recession odds, trust between lenders, and how heavy debts have become.", "Попереджувальні вогні: імовірність рецесії, довіра між кредиторами та тягар боргів.", "Предупреждающие огни: вероятность рецессии, доверие между кредиторами и тяжесть долгов."),
    indicators: ["recession_outlook", "yield_curve", "credit_spreads", "gov_debt", "card_delinquency"],
  },
  {
    slug: "trade", kind: "indicators", icon: "trade", emoji: "🚢", tone: "trade",
    title: t("Trade, energy and food", "Торгівля, енергія та їжа", "Торговля, энергия и еда"),
    intro: t("Whether goods move freely, and what energy and food cost on world markets.", "Чи вільно рухаються товари та скільки коштують енергія і їжа на світових ринках.", "Свободно ли движутся товары и сколько стоят энергия и еда на мировых рынках."),
    indicators: ["world_trade", "gscpi", "chokepoints", "korea_exports", "oil", "natural_gas", "ffpi"],
  },
  {
    slug: "metals", kind: "metals", icon: "metals", emoji: "🔩", tone: "metals",
    title: t("Metals", "Метали", "Металлы"),
    intro: t("What gold, silver, copper and other metals cost, and how their prices have moved.", "Скільки коштують золото, срібло, мідь та інші метали і як змінювалися їхні ціни.", "Сколько стоят золото, серебро, медь и другие металлы и как менялись их цены."),
    indicators: METAL_KEYS,
  },
  {
    slug: "geopolitics", kind: "indicators", icon: "geopolitics", emoji: "🕊️", tone: "geopolitics",
    title: t("Geopolitics", "Геополітика", "Геополитика"),
    intro: t("How tense the world is, how unclear policy is, and what conflicts cost in lives.", "Наскільки напружений світ, наскільки незрозуміла політика та скільки життів забирають конфлікти.", "Насколько напряжён мир, насколько неясна политика и сколько жизней уносят конфликты."),
    indicators: ["gpr_daily", "trade_policy", "epu", "conflict_deaths", "gpr"],
  },
  {
    slug: "luxury", kind: "luxury", icon: "luxury", emoji: "💎", tone: "luxury",
    title: t("Luxury market", "Ринок розкоші", "Рынок роскоши"),
    intro: t("Are wealthy people spending more or less, and what do investors expect next?", "Чи більше витрачають заможні люди, ніж торік, і чого далі чекають інвестори?", "Больше ли тратят состоятельные люди, чем год назад, и чего дальше ждут инвесторы?"),
    indicators: ["luxury_shares", "luxury_sales", "bag_prices", "luxury_interest"],
  },
];

export function getSection(slug: string): SectionDef | undefined {
  return SECTIONS.find((s) => s.slug === slug);
}

/** Every shown indicator lives on one page. Those used only inside calculations have none. */
export function homeOf(indicator: string): SectionDef | undefined {
  return SECTIONS.find((s) => s.indicators?.includes(indicator));
}
