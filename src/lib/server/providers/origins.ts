import "server-only";
import type { OriginId } from "@/lib/data/origins";
import type { Observation } from "@/lib/types";
import { fetchBytes, fetchJson, fetchText, HttpError, parseCsv, splitCsvLine } from "../http";
import { fetchDbnomics } from "./feeds";
import { serialToIso, sheetRows } from "../workbook";
import { unzipFirst } from "../zip";

type Table = Record<string, Observation[]>;

/** "12/31/2026" or "4/2/1971" */
function usDate(text: string): string {
  const [month, day, year] = text.trim().split("/");
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}
const at = (date: string, value: string | undefined): Observation[] => (value?.trim() && Number.isFinite(Number(value)) ? [[date, Number(value)]] : []);

/** The later list wins where both have a date. */
function joined(...lists: Observation[][]): Observation[] {
  return [...new Map(lists.flat()).entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

function difference(a: Observation[], b: Observation[]): Observation[] {
  const other = new Map(b);
  return a.flatMap(([date, value]): Observation[] => (other.has(date) ? [[date, Number((value - other.get(date)!).toFixed(2))]] : []));
}

// --- U.S. Treasury -------------------------------------------------------------------------------

const curve = (kind: "daily_treasury_yield_curve" | "daily_treasury_real_yield_curve", year: number) =>
  fetchText(`https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=${kind}&field_tdr_date_value=${year}&page&_format=csv`, {}, 15_000)
    .then((text) => parseCsv(text))
    // The file of a new year appears with its first trading day.
    .catch((error) => {
      if (error instanceof HttpError && error.status === 404 && year === new Date().getUTCFullYear()) return [];
      throw error;
    });

/** Two years from the Treasury, and the decades before from the Federal Reserve's copy of the same yields. */
export async function fetchTreasury(): Promise<Table> {
  const year = new Date().getUTCFullYear();
  const h15 = (code: string) => fetchDbnomics(`FED/H15/${code}_N.B`);
  const [ten, two, quarter, real, before, now, realBefore, realNow] = await Promise.all([
    h15("RIFLGFCY10"),
    h15("RIFLGFCY02"),
    h15("RIFLGFCM03"),
    h15("RIFLGFCY10_XII"),
    curve("daily_treasury_yield_curve", year - 1),
    curve("daily_treasury_yield_curve", year),
    curve("daily_treasury_real_yield_curve", year - 1),
    curve("daily_treasury_real_yield_curve", year),
  ]);
  const read = (rows: Record<string, string>[], column: string) => rows.flatMap((r) => (r.Date ? at(usDate(r.Date), r[column]) : []));
  const nominal = [...before, ...now];
  const y10 = joined(ten, read(nominal, "10 Yr"));
  return {
    DGS10: y10,
    T10Y2Y: difference(y10, joined(two, read(nominal, "2 Yr"))),
    T10Y3M: difference(y10, joined(quarter, read(nominal, "3 Mo"))).filter(([date]) => date >= "1982"),
    T10YIE: difference(y10, joined(real, read([...realBefore, ...realNow], "10 YR"))),
  };
}

// --- U.S. Bureau of Labor Statistics -------------------------------------------------------------

const BLS_IDS: Record<string, { id: string; survey: string }> = {
  UNRATE: { id: "LNS14000000", survey: "ln" },
  CPIAUCNS: { id: "CUUR0000SA0", survey: "cu" },
  CES0500000003: { id: "CES0500000003", survey: "ce" },
  TEMPHELPS: { id: "CES6056132001", survey: "ce" },
  JTSJOR: { id: "JTS000000000000000JOR", survey: "jt" },
};
interface BlsAnswer {
  status: string;
  message?: string[];
  Results?: { series: { seriesID: string; data: { year: string; period: string; value: string }[] }[] };
}

/** One question covers all five. Without a key the office gives ten years and 25 answers a day, so older years come from a copy. */
export async function fetchBls(): Promise<Table> {
  const year = new Date().getUTCFullYear();
  const names = Object.keys(BLS_IDS);
  const [answer, ...older] = await Promise.all([
    fetchJson<BlsAnswer>("https://api.bls.gov/publicAPI/v1/timeseries/data/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seriesid: names.map((n) => BLS_IDS[n].id), startyear: String(year - 9), endyear: String(year) }),
    }, 15_000),
    ...names.map((n) => fetchDbnomics(`BLS/${BLS_IDS[n].survey}/${BLS_IDS[n].id}`)),
  ]);
  const series = answer.Results?.series ?? [];
  if (answer.status !== "REQUEST_SUCCEEDED" || series.length === 0) throw new Error(`BLS: ${answer.message?.[0] ?? answer.status}`);
  return Object.fromEntries(
    names.map((name, i) => {
      const recent = (series.find((s) => s.seriesID === BLS_IDS[name].id)?.data ?? []).flatMap((d) => (/^M(0[1-9]|1[0-2])$/.test(d.period) ? at(`${d.year}-${d.period.slice(1)}-01`, d.value) : []));
      const first = recent.map(([date]) => date).sort()[0];
      if (!first) throw new Error(`BLS: nothing for ${name}`);
      // Revised months never mix with older versions of themselves.
      return [name, joined(older[i].filter(([date]) => date < first), recent)];
    }),
  );
}

// --- U.S. Census Bureau --------------------------------------------------------------------------

/**
 * One seasonally adjusted U.S. series from a bulk file. The file opens with numbered lists of its
 * categories, measures, places and months, and every row of numbers then points into those lists.
 */
export function readCensus(text: string, category: string, measure: string): Observation[] {
  const part = (title: string) => {
    const from = text.indexOf(`${title}\r\n`);
    if (from < 0) throw new Error(`Census: no ${title}, the file layout changed`);
    const rows = text.slice(text.indexOf("\n", from + title.length + 2) + 1);
    return rows.slice(0, rows.search(/\n\s*\n|$(?![\s\S])/)).split("\n").map((row) => splitCsvLine(row));
  };
  const place = (title: string, code: string) => {
    const row = part(title).find(([, name]) => name === code);
    if (!row) throw new Error(`Census: ${code} is missing in ${title}`);
    return row[0];
  };
  const months = new Map(part("TIME PERIODS").map(([index, name = ""]) => {
    const [month, year] = name.trim().split("-");
    return [index, `${year}-${String(MONTHS.findIndex((m) => m.startsWith(month.toLowerCase())) + 1).padStart(2, "0")}-01`];
  }));
  const rows = text.slice(text.lastIndexOf("per_idx,cat_idx")).split("\n");
  // "et_idx" marks the margins of error, and some files have none.
  const fixed: Record<string, string> = { cat_idx: place("CATEGORIES", category), dt_idx: place("DATA TYPES", measure), et_idx: "0", geo_idx: place("GEO LEVELS", "US"), is_adj: "1" };
  const columns = rows[0].trim().split(",").slice(1, -1);
  if (columns.some((name) => !(name in fixed))) throw new Error(`Census: unknown columns ${columns.join(", ")}`);
  const wanted = `,${columns.map((name) => fixed[name]).join(",")},`;
  return rows.flatMap((row) => {
    const cut = row.indexOf(",");
    const date = row.startsWith(wanted, cut) && months.get(row.slice(0, cut));
    return date ? at(date, row.slice(cut + wanted.length)) : [];
  });
}

const census = async (program: string, category: string, measure: string) =>
  readCensus(unzipFirst(Buffer.from(await fetchBytes(`https://www.census.gov/econ_getzippedfile/?programCode=${program}`, {}, 15_000))).toString("latin1"), category, measure);

// --- One file for one series ---------------------------------------------------------------------

/** Daily spot prices of the Energy Information Administration. It turns hosting platforms away, and then a public repository has a daily copy of the same file. */
async function spot(file: string, copy: string): Promise<Observation[]> {
  try {
    const rows = sheetRows<unknown[]>(await fetchBytes(`https://www.eia.gov/dnav/pet/hist_xls/${file}.xls`, {}, 15_000), "Data 1", { header: 1 });
    return rows.flatMap(([day, value]): Observation[] => (typeof day === "number" && typeof value === "number" ? [[serialToIso(day), value]] : []));
  } catch {
    return parseCsv(await fetchText(`https://raw.githubusercontent.com/datasets/oil-prices/main/data/${copy}-daily.csv`)).flatMap((r) => at(r.Date, r.Price));
  }
}

/** Monthly commodity prices of the International Monetary Fund. */
const commodity = async (code: string) =>
  parseCsv(await fetchText(`https://api.imf.org/external/sdmx/3.0/data/dataflow/IMF.RES/PCPS/+/G001.${code}.USD.M`, { headers: { Accept: "application/vnd.sdmx.data+csv" } }, 15_000))
    .flatMap((r) => (/^\d{4}-M\d{2}$/.test(r.TIME_PERIOD) ? at(`${r.TIME_PERIOD.replace("M", "")}-01`, r.OBS_VALUE) : []))
    .sort(([a], [b]) => (a < b ? -1 : 1));

/** Every week since 1967 in the report of the Department of Labor. The newest weeks stay blank there until they are final. */
async function joblessClaims(): Promise<Observation[]> {
  const text = await fetchText("https://oui.doleta.gov/unemploy/wkclaims/report.asp", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `level=us&strtdate=1967&enddate=${new Date().getUTCFullYear()}&filetype=xml&submit=Submit`,
  }, 15_000);
  return [...text.matchAll(/<weekEnded>([\d/]+)<\/weekEnded>\s*<InitialClaims>(?:(?!<\/InitialClaims>)[\s\S])*?<SA>([\d,]+)<\/SA>/g)].flatMap(([, day, value]) => at(usDate(day), value.replace(/,/g, "")));
}

/** Rows of an uncertainty workbook: year, month, value. */
async function policyIndex(file: string, column: string, sheet = 0): Promise<Observation[]> {
  const rows = sheetRows<Record<string, unknown>>(await fetchBytes(`https://www.policyuncertainty.com/media/${file}`, {}, 15_000), sheet);
  return rows.flatMap((r): Observation[] => {
    const [year, month, value] = [Number(r.Year), Number(r.Month), r[column]];
    return year > 1900 && month >= 1 && month <= 12 && typeof value === "number" ? [[`${year}-${String(month).padStart(2, "0")}-01`, value]] : [];
  });
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const POSTINGS = "https://raw.githubusercontent.com/hiring-lab/job_postings_tracker/master/US";

export const ORIGIN_FILES: Record<string, () => Promise<Observation[]>> = {
  VIXCLS: async () => parseCsv(await fetchText("https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv")).flatMap((r) => at(usDate(r.DATE), r.CLOSE)),
  DFEDTARU: async () => {
    // The Federal Reserve sets a range since the end of 2008.
    const { refRates } = await fetchJson<{ refRates: { effectiveDate: string; targetRateTo?: number }[] }>(
      `https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=2008-12-16&endDate=${new Date().toISOString().slice(0, 10)}`, {}, 15_000);
    return refRates.flatMap((r): Observation[] => (typeof r.targetRateTo === "number" ? [[r.effectiveDate, r.targetRateTo]] : [])).reverse();
  },
  MORTGAGE30US: async () => parseCsv(await fetchText("https://www.freddiemac.com/pmms/docs/PMMS_history.csv")).flatMap((r) => at(usDate(r.date), r.pmms30)),
  UMCSENT: async () =>
    parseCsv(await fetchText("https://www.sca.isr.umich.edu/files/tbmics.csv")).flatMap((r) => {
      const month = MONTHS.indexOf(r.Month?.trim().toLowerCase()) + 1;
      return month > 0 ? at(`${r.YYYY.trim()}-${String(month).padStart(2, "0")}-01`, r.ICS_ALL) : [];
    }),
  WEI: async () => {
    const rows = sheetRows<unknown[]>(await fetchBytes("https://www.dallasfed.org/-/media/documents/research/wei/weekly-economic-index.xlsx", {}, 15_000), "2008-current", { header: 1 });
    return rows.flatMap(([day, value]): Observation[] => {
      if (typeof value !== "number") return [];
      return typeof day === "number" ? [[serialToIso(day), value]] : /^\d+\/\d+\/\d{4}$/.test(String(day)) ? [[usDate(String(day)), value]] : [];
    });
  },
  IHLIDXUS: async () =>
    parseCsv(await fetchText(`${POSTINGS}/aggregate_job_postings_US.csv`)).flatMap((r) => (r.variable === "total postings" ? at(r.date, r.indeed_job_postings_index_SA) : [])),
  IHLIDXUSTPSOFTDEVE: async () => {
    // Twelve megabytes for every occupation, so only the lines that matter are split.
    const text = await fetchText(`${POSTINGS}/job_postings_by_sector_US.csv`, {}, 20_000);
    return text.split("\n").flatMap((line) => {
      if (!line.includes(",total postings,Software Development")) return [];
      const [date, , value] = line.split(",");
      return at(date, value);
    });
  },
  RSAFS: () => census("MARTS", "44X72", "SM"),
  NEWORDER: () => census("M3ADV", "NXA", "NO"),
  PERMIT: () => census("RESCONST", "APERMITS", "TOTAL"),
  PNGASEUUSDM: () => commodity("PNGASEU"),
  ICSA: joblessClaims,
  DCOILBRENTEU: () => spot("RBRTEd", "brent"),
  DCOILWTICO: () => spot("RWTCd", "wti"),
  USEPUINDXM: () => policyIndex("US_Policy_Uncertainty_Data.xlsx", "Three_Component_Index", 1),
  GEPUCURRENT: () => policyIndex("Global_Policy_Uncertainty_Data.xlsx", "GEPU_current"),
  EUEPUINDXM: () => policyIndex("Europe_Policy_Uncertainty_Data.xlsx", "European_News_Index"),
};

/** Which shared file holds a series, when several come in one answer. */
export const ORIGIN_TABLES: Partial<Record<OriginId, "treasury" | "bls">> = {
  DGS10: "treasury", T10Y2Y: "treasury", T10Y3M: "treasury", T10YIE: "treasury",
  UNRATE: "bls", CPIAUCNS: "bls", CES0500000003: "bls", TEMPHELPS: "bls", JTSJOR: "bls",
};
