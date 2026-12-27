import type { SeriesSpec } from "@/lib/server/providers/specs";
import { fred, l, type IndicatorDef } from "./builders";

/** Industry, jobs, consumers, housing, household and financial conditions. */

const US = "United States";

const bis = (file: "DSR" | "SPP", key: string, label: string, unit: string, geography: string, note?: string): SeriesSpec => ({
  provider: "bis", file, key, label, unit, freq: "Q", geography, note, lag: file === "SPP" ? 100 : 155,
});
const realHome = (code: string, geography: string, note?: string) => bis("SPP", `Q:${code}:R:628`, "Real house prices", "index, 2010 = 100", geography, note);
const realHomeGrowth = (code: string, geography: string) => bis("SPP", `Q:${code}:R:771`, "Real house prices, y/y", "% y/y", geography);

const vacancies = (measure: "total" | "advertised" | "unadvertised", label: string): SeriesSpec => ({
  provider: "scb_vacancies", measure, label, unit: "job openings", freq: "Q", geography: "Sweden", lag: 60,
  note: measure === "unadvertised" ? "Calculated here as total minus advertised openings from the same table." : undefined,
});

const US_SERIES = l(
  "This is a US statistic. No equivalent open series is integrated for this region.",
  "Це статистика США. Відповідного відкритого ряду для цього регіону не інтегровано.",
  "Это статистика США. Соответствующий открытый ряд для этого региона не интегрирован.",
);
const usOnly = { world: US_SERIES, cn: US_SERIES, eu: US_SERIES, se: US_SERIES, ua: US_SERIES };

export const ACTIVITY_INDICATORS: IndicatorDef[] = [
  // --- Industry ---

  // --- Labour market ---
  {
    key: "jobless_claims",
    title: l("New unemployment claims", "Нові заявки з безробіття", "Новые заявки по безработице"),
    regions: { us: [fred("ICSA", "Initial claims, seasonally adjusted", "people a week", "W", US)] },
    unavailable: usOnly,
  },
  {
    key: "software_jobs",
    baseline: 100,
    title: l("Software developer jobs", "Вакансії розробників", "Вакансии разработчиков"),
    regions: {
      us: [
        fred("IHLIDXUSTPSOFTDEVE", "Software development postings", "index, 1 Feb 2020 = 100", "D", US, { lag: 16 }),
        fred("IHLIDXUS", "All postings", "index, 1 Feb 2020 = 100", "D", US, { lag: 16 }),
      ],
    },
    unavailable: usOnly,
  },
  {
    key: "swedish_vacancies",
    title: l("Open jobs in Sweden", "Вакансії у Швеції", "Вакансии в Швеции"),
    regions: { se: [vacancies("total", "All job openings"), vacancies("advertised", "Advertised"), vacancies("unadvertised", "Unadvertised")] },
  },
  {
    key: "wages",
    title: l("Wage growth", "Зростання зарплат", "Рост зарплат"),
    regions: { us: [fred("CES0500000003", "Average hourly earnings, private sector, y/y", "% y/y", "M", US, { transform: "yoy", lag: 7 })] },
    unavailable: usOnly,
  },

  // --- Consumers and luxury ---

  // --- Housing ---
  {
    key: "real_house_prices",
    title: l("Home prices", "Ціни на житло", "Цены на жильё"),
    regions: {
      us: [realHome("US", US), realHomeGrowth("US", US)],
      cn: [realHome("CN", "China"), realHomeGrowth("CN", "China")],
      eu: [realHome("XM", "Euro area", "Euro area, not all EU-27."), realHomeGrowth("XM", "Euro area")],
      se: [realHome("SE", "Sweden"), realHomeGrowth("SE", "Sweden")],
      world: [
        { ...realHome("5R", "Advanced economies"), label: "Advanced economies" },
        { ...realHome("4T", "Emerging economies"), label: "Emerging economies" },
      ],
    },
    compare: [["US", US], ["CN", "China"], ["XM", "Euro area"], ["SE", "Sweden"], ["5R", "Advanced economies"], ["4T", "Emerging economies"]].map(([code, name]) => ({ ...realHomeGrowth(code, name), label: name })),
  },
  {
    key: "mortgage_rate",
    title: l("Mortgage rate", "Іпотечна ставка", "Ипотечная ставка"),
    regions: { us: [fred("MORTGAGE30US", "30-year fixed mortgage (Freddie Mac)", "%", "W", US)] },
    unavailable: usOnly,
  },

  // --- Household finance ---
  {
    key: "card_delinquency",
    title: l("Overdue credit cards", "Прострочені кредитки", "Просроченные кредитки"),
    regions: { us: [fred("DRCCLACBS", "Credit card delinquency rate, all commercial banks", "% of balances", "Q", US, { lag: 55 })] },
    unavailable: usOnly,
  },

  // --- Credit cycle, rates, currency ---
  {
    key: "dollar",
    title: l("US dollar strength", "Сила долара США", "Сила доллара США"),
    regions: { us: [fred("DTWEXBGS", "Broad trade-weighted dollar index", "index, January 2006 = 100", "D", US, { lag: 7 })] },
    unavailable: { ...usOnly, world: l("The dollar index is a US series. Open the USA view.", "Індекс долара — це ряд США. Відкрийте вигляд США.", "Индекс доллара — это ряд США. Откройте вид США.") },
  },
];
