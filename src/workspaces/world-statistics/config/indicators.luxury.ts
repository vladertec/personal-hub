import type { SeriesSpec } from "@/lib/server/providers/specs";
import type { SalesOf } from "@/lib/data/luxury";
import { l, type IndicatorDef } from "./builders";
import { CHARTED, LUXURY_SHARES } from "./luxury";

/** Demand for luxury, seen from four sides that must not be mixed up: sales, prices, interest and shares. */

/** Richemont is the last to report, about 45 days after the quarter. */
const sales = (of: SalesOf, label: string): SeriesSpec => ({ provider: "luxury_sales", of, label, unit: "% y/y", freq: "Q", geography: "World", lag: 48 });

const interest = (brand: Extract<SeriesSpec, { provider: "brand_interest" }>["brand"], label: string): SeriesSpec => ({
  provider: "brand_interest", brand, label, unit: "views per million Wikipedia views", freq: "M", geography: "World", lag: 5,
});

const COMPANIES = LUXURY_SHARES.map(({ symbol, name, currency }): SeriesSpec => ({ provider: "yahoo", symbol, label: name, unit: currency, freq: "D", geography: "Europe", lag: 3, from: "2020-12-01" }));

const BY_COMPANY = l("by company", "за компаніями", "по компаниям");

export const LUXURY_INDICATORS: IndicatorDef[] = [
  {
    key: "luxury_sales",
    title: l("Sales of luxury companies", "Продажі люксових компаній", "Продажи люксовых компаний"),
    regions: { world: [sales("together", "Four groups together")] },
    compare: [sales("lvmh", "LVMH"), sales("hermes", "Hermès"), sales("kering", "Kering"), sales("richemont", "Richemont")],
    compareTitle: BY_COMPANY,
    baseline: 0,
    columns: true,
  },
  {
    key: "bag_prices",
    title: l("Luxury handbag index", "Індекс люксових сумок", "Индекс люксовых сумок"),
    regions: { world: [{ provider: "bag_prices", label: "Second-hand luxury bags", unit: "index points", freq: "W", geography: "World", lag: 7 }] },
  },
  {
    key: "luxury_interest",
    title: l("Interest in luxury brands", "Інтерес до люксових брендів", "Интерес к люксовым брендам"),
    regions: { world: [interest("together", "Five brands together")] },
    compare: [interest("hermes", "Hermès"), interest("vuitton", "Louis Vuitton"), interest("chanel", "Chanel"), interest("gucci", "Gucci"), interest("dior", "Dior")],
    compareTitle: l("by brand", "за брендами", "по брендам"),
  },
  {
    key: "luxury_shares",
    price: true,
    reference: "stock_index",
    title: l("Ten luxury leaders together", "Десять лідерів розкоші разом", "Десять лидеров роскоши вместе"),
    regions: { world: [{ provider: "luxury_basket", label: "Ten luxury companies", unit: "index points", freq: "D", geography: "Europe", lag: 3, note: "Calculated in this hub: ten equal parts in euros, set again every quarter. The members are those of the STOXX Europe Luxury 10. That index itself has no open history." }] },
    compare: COMPANIES.slice(0, CHARTED),
    compareTitle: BY_COMPANY,
  },
  {
    key: "luxury_companies",
    title: l("Shares of single companies", "Акції окремих компаній", "Акции отдельных компаний"),
    regions: { world: COMPANIES },
  },
];
