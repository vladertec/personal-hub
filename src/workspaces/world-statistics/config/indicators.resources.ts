import { fred, l, NA_WORLD, WORLD_MARKET_ONLY, type IndicatorDef } from "./builders";
import type { SeriesSpec } from "@/lib/server/providers/specs";

/** Trade, supply chains, energy, food. */

const chokepoint = (id: number, label: string, note?: string): SeriesSpec => ({
  provider: "portwatch", id: `chokepoint${id}`, label, unit: "ships a day, 7-day average", freq: "D", geography: label, transform: "ma7", lag: 9, note,
});

/** Checked in December 2026: the UK's maritime office counted 174 crossings in a week, PortWatch about 25. */
const DARK_SHIPS = "Counts ships that broadcast their position. Since March 2026 many cross Hormuz without doing so, so the real fall is smaller than shown.";

const fao = (column: string, label: string): SeriesSpec => ({
  provider: "fao", column, label, unit: "index, 2014–2016 = 100", freq: "M", geography: "World", lag: 10,
});

const KOREA = "South Korea";

const trade = (code: string, label: string, geography: string, note?: string): SeriesSpec => ({
  provider: "cpb_trade", code, label, unit: "index, 2021 = 100", freq: "M", geography, lag: 57, note,
});
const goods = (area: string, geography: string, note?: string) => [trade(`xgz_${area}_qnmi_sn`, "Exports", geography, note), trade(`mgz_${area}_qnmi_sn`, "Imports", geography, note)];

const DEFS: IndicatorDef[] = [
  // --- Trade and supply chains ---
  {
    key: "world_trade",
    title: l("World trade in goods", "Світова торгівля товарами", "Мировая торговля товарами"),
    regions: {
      world: [trade("tgz_w1_qnmi_sn", "Volume of world trade", "World")],
      us: goods("us", "United States"),
      cn: goods("cn", "China"),
      eu: goods("e6", "Euro area", "Euro area only, not all EU-27."),
    },
  },
  {
    key: "gscpi",
    baseline: 0,
    title: l("Supply chain pressure", "Тиск на ланцюги постачання", "Давление на цепочки поставок"),
    regions: { world: [{ provider: "nyfed_gscpi", label: "Global Supply Chain Pressure Index", unit: "standard deviations from average", freq: "M", geography: "World", lag: 6 }] },
  },
  {
    key: "chokepoints",
    title: l("Ships through key straits", "Судна через ключові протоки", "Суда через ключевые проливы"),
    regions: {
      world: [chokepoint(1, "Suez Canal"), chokepoint(2, "Panama Canal"), chokepoint(6, "Strait of Hormuz", DARK_SHIPS), chokepoint(4, "Bab el-Mandeb Strait"), chokepoint(5, "Malacca Strait"), chokepoint(7, "Cape of Good Hope")],
      eu: [chokepoint(9, "Dover Strait"), chokepoint(8, "Gibraltar Strait"), chokepoint(10, "Oresund Strait")],
      ua: [chokepoint(3, "Bosporus Strait")],
      cn: [chokepoint(11, "Taiwan Strait")],
    },
    unavailable: {
      us: l("None of the tracked chokepoints lies in US waters.", "Жодне з відстежуваних вузьких місць не лежить у водах США.", "Ни одно из отслеживаемых узких мест не лежит в водах США."),
    },
  },
  {
    key: "korea_exports",
    baseline: 0,
    title: l("South Korean exports", "Експорт Південної Кореї", "Экспорт Южной Кореи"),
    regions: { world: [fred("XTEXVA01KRM667S", "South Korea, goods exports, y/y", "% y/y", "M", KOREA, { transform: "yoy", lag: 40, note: "One country, used as an early signal. Not a world aggregate." })] },
  },

  // --- Energy and resources ---
  {
    key: "oil",
    title: l("Oil price", "Ціна нафти", "Цена нефти"),
    regions: { world: [fred("DCOILBRENTEU", "Brent crude, spot", "USD per barrel", "D", "World", { lag: 6 })], us: [fred("DCOILWTICO", "WTI crude, spot", "USD per barrel", "D", "United States", { lag: 6 })] },
  },
  {
    key: "natural_gas",
    title: l("Gas price", "Ціна газу", "Цена газа"),
    regions: {
      us: [fred("DHHNGSP", "Henry Hub, spot", "USD per million BTU", "D", "United States", { lag: 6 })],
      eu: [fred("PNGASEUUSDM", "European gas (TTF), monthly average", "USD per million BTU", "M", "Europe", { lag: 45, note: "Europe-wide hub price, not an EU-27 statistic." })],
      world: [
        fred("PNGASEUUSDM", "European gas (TTF), monthly average", "USD per million BTU", "M", "Europe", { lag: 45 }),
        fred("PNGASJPUSDM", "LNG delivered to Asia, monthly average", "USD per million BTU", "M", "Asia", { lag: 45 }),
        fred("PNGASUSUSDM", "Henry Hub, monthly average", "USD per million BTU", "M", "United States", { lag: 45 }),
      ],
    },
    unavailable: {
      cn: l("See the Asian LNG price in the Worldwide view.", "Див. ціну азійського LNG у світовому вигляді.", "См. цену азиатского СПГ в мировом виде."),
    },
  },

  // --- Food and agriculture ---
  {
    key: "ffpi",
    title: l("World food prices", "Світові ціни на їжу", "Мировые цены на еду"),
    regions: { world: [fao("Food Price Index", "FAO Food Price Index")] },
  },
];

export const RESOURCE_INDICATORS: IndicatorDef[] = DEFS.map((def) => ({ ...def, unavailable: { ...worldOnly(def), ...def.unavailable } }));

function worldOnly(def: Pick<IndicatorDef, "regions">): IndicatorDef["unavailable"] {
  if (!def.regions.world) return { world: NA_WORLD };
  return Object.keys(def.regions).length > 1 ? {} : WORLD_MARKET_ONLY;
}
