import type { SeriesSpec } from "@/lib/server/providers/specs";
import { eurostat, l, NA_WORLD, type IndicatorDef } from "./builders";

/** Technology in use, and the daily count of news about conflicts. */

const EV_AREA = { world: ["World", "World"], us: ["United States", "United States"], cn: ["China", "China"], eu: ["EU", "EU-27"], se: ["Sweden", "Sweden"], ua: ["Ukraine", "Ukraine"] } as const;
type EvRegion = keyof typeof EV_AREA;
const EV_REGIONS: EvRegion[] = ["world", "us", "cn", "eu", "se", "ua"];
const ev = (r: EvRegion, metric: "share" | "share12", label: string, unit: string): SeriesSpec => ({
  provider: "ember_ev", area: EV_AREA[r][0], metric, label, unit, freq: "M", geography: EV_AREA[r][1], lag: r === "ua" ? 110 : 30,
});
const evRegions = (build: (r: EvRegion) => SeriesSpec[]) => Object.fromEntries(EV_REGIONS.map((r) => [r, build(r)]));

const AI_USE = { size_emp: "GE10", unit: "PC_ENT", indic_is: "E_AI_TANY", nace_r2: "C10-S951_X_K" };
const aiUse = (geo: string, geography: string, note?: string): SeriesSpec =>
  eurostat("isoc_eb_ai", { ...AI_USE, geo }, geography, "% of companies", "A", { lag: 45, note }, geography);

const aiMoney = (entity: string): SeriesSpec => ({
  provider: "owid", slug: "private-investment-in-artificial-intelligence", entity, column: "private_investment",
  label: entity, unit: "USD, inflation-adjusted", freq: "A", geography: entity, lag: 150,
});

const EUROPE_ONLY = l(
  "Eurostat covers Europe only. Similar surveys elsewhere ask different questions, so they are not shown as the same thing.",
  "Eurostat охоплює лише Європу. Схожі опитування в інших країнах ставлять інші запитання, тож їх не показано як те саме.",
  "Eurostat охватывает только Европу. Похожие опросы в других странах задают другие вопросы, поэтому они не показаны как то же самое.",
);

export const INNOVATION_INDICATORS: IndicatorDef[] = [
  // --- Mobility ---
  {
    key: "ev_share",
    title: l("Electric car sales", "Продажі електромобілів", "Продажи электромобилей"),
    regions: evRegions((r) => [ev(r, "share12", "Plug-in share, 12 months", "% of new cars"), ev(r, "share", "Plug-in share, single month", "% of new cars")]),
    compare: EV_REGIONS.map((r) => ev(r, "share12", EV_AREA[r][1], "% of new cars")),
  },

  // --- Innovation ---
  {
    key: "ai_adoption",
    title: l("Companies using AI", "Компанії, що використовують ШІ", "Компании, использующие ИИ"),
    regions: { eu: [aiUse("EU27_2020", "EU-27")], se: [aiUse("SE", "Sweden", "Eurostat marks a break in the Swedish series in 2023.")] },
    unavailable: { us: EUROPE_ONLY, cn: EUROPE_ONLY, world: EUROPE_ONLY, ua: EUROPE_ONLY },
    compare: [["EU27_2020", "EU-27"], ["DK", "Denmark"], ["SE", "Sweden"], ["FI", "Finland"], ["NL", "Netherlands"], ["DE", "Germany"], ["FR", "France"], ["ES", "Spain"], ["IT", "Italy"], ["PL", "Poland"]].map(([geo, name]) => aiUse(geo, name)),
  },
  {
    key: "ai_investment",
    title: l("Investment in AI", "Інвестиції в ШІ", "Инвестиции в ИИ"),
    regions: { world: [aiMoney("World")], us: [aiMoney("United States")], cn: [aiMoney("China")] },
    unavailable: { eu: l("The dataset has a Europe total that includes the UK, not an EU-27 one. See the comparison.", "Набір має підсумок для Європи разом із Великою Британією, а не для ЄС-27. Див. порівняння.", "В наборе есть итог для Европы вместе с Великобританией, а не для ЕС-27. См. сравнение.") },
    compare: ["World", "United States", "China", "Europe"].map((name) => ({ ...aiMoney(name), note: name === "Europe" ? "Geographic Europe including the UK, not EU-27." : undefined })),
  },

  // --- Geopolitics, faster series ---
  {
    key: "gpr_daily",
    title: l("Geopolitical tension", "Геополітична напруга", "Геополитическая напряжённость"),
    regions: {
      world: (["GPRD", "GPRD_THREAT", "GPRD_ACT"] as const).map((column) => ({
        provider: "gpr_daily", column, transform: "ma7", freq: "D", geography: "World", unit: "index, 1985–2019 = 100", lag: 7,
        label: column === "GPRD" ? "Geopolitical risk" : column === "GPRD_THREAT" ? "Threats" : "Acts",
      })),
    },
  },
].map((def) => ({ ...def, unavailable: { ...(("world" in def.regions) ? {} : { world: NA_WORLD }), ...("unavailable" in def ? def.unavailable : {}) } })) as IndicatorDef[];
