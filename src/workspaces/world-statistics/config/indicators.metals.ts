import type { SeriesSpec } from "@/lib/server/providers/specs";
import type { L10n } from "@/lib/types";
import { l, WORLD_MARKET_ONLY, type IndicatorDef } from "./builders";

/** Prices of metals. Daily where an open source has a reliable daily price, otherwise monthly averages. */

const OUNCE = "USD per ounce";
const TONNE = "USD per tonne";

const NEW_YORK = "Price of the nearest futures contract in New York, for a troy ounce (31.1 g).";
/** Before this date the daily history of platinum and palladium has gaps of two months. */
const NO_GAPS_FROM = "2010-03-01";

const daily = (symbol: string, label: string, extra: Partial<SeriesSpec> = {}): SeriesSpec =>
  ({ provider: "yahoo", symbol, label, unit: OUNCE, freq: "D", geography: "World", note: NEW_YORK, ...extra }) as SeriesSpec;

const monthly = (column: string, label: string, extra: Partial<SeriesSpec> = {}): SeriesSpec =>
  ({ provider: "pink_sheet", column, label, unit: TONNE, freq: "M", geography: "World", lag: 5, note: "Average of the month at the London Metal Exchange.", ...extra }) as SeriesSpec;

const GOLD = daily("GC=F", "Gold");
const SILVER = daily("SI=F", "Silver");
const PLATINUM = daily("PL=F", "Platinum", { from: NO_GAPS_FROM });
const PALLADIUM = daily("PA=F", "Palladium", { from: NO_GAPS_FROM });
const COPPER = daily("HG=F", "Copper", { unit: TONNE, transform: "tonne", note: "Price of the nearest futures contract in New York, converted from pounds. Because of US tariffs it can differ from the price in London." });
/** US tariffs bend the price in New York, so comparisons and the trade verdict use the one from London. */
export const LONDON_COPPER = monthly("Copper", "Copper");
const ALUMINIUM = monthly("Aluminum", "Aluminium");
const NICKEL = monthly("Nickel", "Nickel");
const ZINC = monthly("Zinc", "Zinc");
const LEAD = monthly("Lead", "Lead");
const TIN = monthly("Tin", "Tin");
/** Up to 2005 the workbook holds yearly contracts, which are another kind of price. */
const IRON_ORE = monthly("Iron ore, cfr spot", "Iron ore", { from: "2006-01-01", note: "Average of the month for ore with 62% iron, delivered to China." });

const PRECIOUS = [GOLD, SILVER, PLATINUM, PALLADIUM];
const INDUSTRIAL = [COPPER, ALUMINIUM, NICKEL, ZINC, LEAD, TIN, IRON_ORE];

/** Lines that start at 100 have to start on the same day. */
const since = (from: string, specs: SeriesSpec[]) => specs.map((spec) => ({ ...spec, from }));

const metal = (key: string, title: L10n, spec: SeriesSpec): IndicatorDef => {
  const precious = PRECIOUS.includes(spec);
  return {
    key,
    price: true,
    title,
    regions: { world: [spec] },
    unavailable: WORLD_MARKET_ONLY,
    compare: precious ? since(NO_GAPS_FROM, PRECIOUS) : since("2006-01-01", [LONDON_COPPER, ...INDUSTRIAL.slice(1)]),
    compareTitle: precious ? l("next to other precious metals", "поруч з іншими дорогоцінними", "рядом с другими драгоценными") : l("next to other industrial metals", "поруч з іншими промисловими", "рядом с другими промышленными"),
  };
};

export const METAL_INDICATORS: IndicatorDef[] = [
  metal("gold", l("Gold", "Золото", "Золото"), GOLD),
  metal("silver", l("Silver", "Срібло", "Серебро"), SILVER),
  metal("platinum", l("Platinum", "Платина", "Платина"), PLATINUM),
  metal("palladium", l("Palladium", "Паладій", "Палладий"), PALLADIUM),
  metal("copper", l("Copper", "Мідь", "Медь"), COPPER),
  metal("aluminium", l("Aluminium", "Алюміній", "Алюминий"), ALUMINIUM),
  metal("nickel", l("Nickel", "Нікель", "Никель"), NICKEL),
  metal("zinc", l("Zinc", "Цинк", "Цинк"), ZINC),
  metal("lead", l("Lead", "Свинець", "Свинец"), LEAD),
  metal("tin", l("Tin", "Олово", "Олово"), TIN),
  metal("iron_ore", l("Iron ore", "Залізна руда", "Железная руда"), IRON_ORE),
  /** All of them in one answer, for the tiles beside the chart and the ranking below it. */
  {
    key: "metals",
    title: l("All metals", "Усі метали", "Все металлы"),
    regions: { world: since(NO_GAPS_FROM, [...PRECIOUS, ...INDUSTRIAL]) },
  },
];

/** The tiles, in the order of the answer above. The sign is the one from the periodic table. */
export const METAL_GROUPS = [
  { id: "precious", unit: OUNCE, metals: [["gold", "Au"], ["silver", "Ag"], ["platinum", "Pt"], ["palladium", "Pd"]] },
  { id: "industrial", unit: TONNE, metals: [["copper", "Cu"], ["aluminium", "Al"], ["nickel", "Ni"], ["zinc", "Zn"], ["lead", "Pb"], ["tin", "Sn"], ["iron_ore", "Fe"]] },
] as const;

export const METAL_KEYS: string[] = METAL_GROUPS.flatMap((group) => group.metals.map(([key]) => key));
