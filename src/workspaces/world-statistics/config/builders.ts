import type { Ink } from "@/components/charts/inks";
import type { SeriesSpec } from "@/lib/server/providers/specs";
import type { Frequency, L10n, RegionId } from "@/lib/types";

export interface IndicatorDef {
  key: string;
  title: L10n;
  /** Series per region. A missing region means "not available"; see `unavailable`. */
  regions: Partial<Record<RegionId, SeriesSpec[]>>;
  unavailable?: Partial<Record<RegionId, L10n>>;
  /** Same-source series across regions — used for comparison bars and the matrix heatmap. */
  compare?: SeriesSpec[];
  /** Names what is compared when it is not regions, e.g. companies. */
  compareTitle?: L10n;
  /** A level with a published meaning, such as 0 for a balance or 100 for a trend index. */
  baseline?: number;
  /** A price: what counts is the change over the chosen window, and a comparison starts every line at 100. */
  price?: boolean;
  /** Another price indicator whose change over the same window is written next to this one. */
  reference?: string;
  /** A colour that says more than the topic's: red for a loss. */
  ink?: Ink;
  /** A scale with two ends. What lies beyond `low` and `high` is tinted on the chart. */
  scale?: { min: number; max: number; low: number; high: number };
  /** A yearly change that is clearer as columns up and down from zero than as a line. */
  columns?: boolean;
  /** Region shown until the reader picks one. Without it the world opens first, where a world series exists. */
  start?: RegionId;
}

export const l = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

type Extra = Partial<Pick<SeriesSpec, "transform" | "note" | "lag" | "fallback">>;

export const fred = (id: string, label: string, unit: string, freq: Frequency, geography: string, extra: Extra = {}): SeriesSpec => ({
  provider: "fred", id, label, unit, freq, geography, ...extra,
});

const WB_NAMES: Record<string, string> = {
  USA: "United States", CHN: "China", EUU: "EU-27", WLD: "World", SWE: "Sweden", UKR: "Ukraine",
};
const WB_ALL = ["WLD", "USA", "CHN", "EUU", "SWE", "UKR"];

export const wb = (country: string, indicator: string, unit: string, extra: Extra = {}): SeriesSpec => ({
  provider: "worldbank", country, indicator, label: WB_NAMES[country], unit, freq: "A", geography: WB_NAMES[country], ...extra,
});
export const wbAll = (indicator: string, unit: string) => WB_ALL.map((c) => wb(c, indicator, unit));

export const eurostat = (
  dataset: string,
  params: Record<string, string>,
  label: string,
  unit: string,
  freq: Frequency,
  extra: Extra = {},
  geography = "EU-27",
): SeriesSpec => ({
  provider: "eurostat", dataset, params: { geo: "EU27_2020", ...params }, label, unit, freq, geography, ...extra,
});

/** Same Eurostat dataset as the EU-27 series, fixed to Sweden. */
export const seStat = (dataset: string, params: Record<string, string>, label: string, unit: string, freq: Frequency, extra: Extra = {}): SeriesSpec =>
  eurostat(dataset, { geo: "SE", ...params }, label, unit, freq, extra, "Sweden");

const IMF_NAMES: Record<string, string> = {
  USA: "United States", CHN: "China", G998: "European Union", SWE: "Sweden", UKR: "Ukraine",
  G110: "Advanced economies", G200: "Emerging market & developing economies",
};
export const imf = (country: string, indicator: string, unit: string): SeriesSpec => ({
  provider: "imf", country, indicator, label: IMF_NAMES[country], unit, freq: "A", geography: IMF_NAMES[country],
});

export const bisRate = (code: string, label: string, geography = label): SeriesSpec => ({
  provider: "bis", file: "CBPOL", key: `M:${code}`, label, unit: "%", freq: "M", geography, lag: 25,
});

export const gprc = (iso: string, name: string): SeriesSpec => ({
  provider: "gpr", column: `GPRC_${iso}`, label: `GPR — ${name}`, unit: "share of articles, %", freq: "M", geography: name,
});

export const owidDeaths = (entity: string, label: string): SeriesSpec => ({
  provider: "owid", slug: "deaths-in-armed-conflicts-by-region", entity,
  column: "number_deaths_ongoing_conflicts__conflict_type_all", label, unit: "deaths", freq: "A", geography: label, lag: 260,
});

export const ciss = (area: string, label: string): SeriesSpec => ({
  provider: "ecb", flow: "CISS", key: `D.${area}.Z0Z.4F.EC.SS_CIN.IDX`, label, unit: "index (0–1)", freq: "D", geography: label,
});

export const oecdCli = (area: string, label: string, fallback: SeriesSpec["fallback"]): SeriesSpec => ({
  provider: "oecd", flow: "OECD.SDD.STES,DSD_STES@DF_CLI,4.1", key: "USA+CHN+G20.M.LI...AA...H", area,
  label, unit: "index, long-term avg = 100", freq: "M", geography: label, fallback, lag: 20,
});

export const yahooDrawdown = (symbol: string, label: string, geography: string, note?: string): SeriesSpec => ({
  provider: "yahoo", symbol, label, unit: "% below previous peak", freq: "D", geography, transform: "drawdown", note,
});

// --- Reusable "not available" explanations ------------------------------------------------

export const NA_NBS = l(
  "China's National Bureau of Statistics publishes this monthly, but it offers no stable open API that could be integrated reliably.",
  "Національне бюро статистики Китаю публікує цей показник щомісяця, але не має стабільного відкритого API для надійної інтеграції.",
  "Национальное бюро статистики Китая публикует этот показатель ежемесячно, но не предоставляет стабильного открытого API для надёжной интеграции.",
);
const ON_WORLD_MARKET = l(
  "This is a world-market series. Open the Worldwide view to see it.",
  "Це ряд світового ринку. Відкрийте світовий вигляд, щоб його побачити.",
  "Это ряд мирового рынка. Откройте мировой вид, чтобы его увидеть.",
);
/** Commodity and shipping prices are set on world markets, so other regions point to that view. */
export const WORLD_MARKET_ONLY: IndicatorDef["unavailable"] = { us: ON_WORLD_MARKET, cn: ON_WORLD_MARKET, eu: ON_WORLD_MARKET, se: ON_WORLD_MARKET, ua: ON_WORLD_MARKET };

export const NA_WORLD = l(
  "No official world aggregate exists for this indicator.",
  "Офіційного світового агрегату для цього показника не існує.",
  "Официального мирового агрегата для этого показателя не существует.",
);

/** Shown when a region has no spec and no more specific explanation. */
export const REGION_GAP: L10n = l(
  "No reliable open series is integrated for this region. Another country's figures are not shown in its place.",
  "Для цього регіону немає надійного відкритого ряду. Дані іншої країни замість нього не показуються.",
  "Для этого региона нет надёжного открытого ряда. Данные другой страны вместо него не показываются.",
);
