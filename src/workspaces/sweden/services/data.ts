import "server-only";
import { DATA_VERSION } from "@/lib/dataVersion";
import { cached, HOUR, type Cached, type CacheOptions } from "@/lib/server/cache";
import { fetchJson } from "@/lib/server/http";
import { fetchScb } from "@/lib/server/providers/scb";
import { AI_GROUPS, AI_TOPICS, ROLES, roleById, SKILLS, TRAITS, type Area, type Skill, type Trait } from "../config/ads";
import { addMonths, lastFullMonth } from "../domain/months";
import { tableFor } from "../domain/tax";
import type { AdsData, AdsResponse, AiUseResponse, Chance, Direction, Kept, LatestQuery, LatestResponse, OutlookResponse, OutlookRow, PayResponse, PayRow, Supply, TaxLine, TaxResponse } from "../domain/types";
import { newAds, newestAds, openAds, openAdsWithAny, type AdsFilter } from "./jobtech";

const DAY = 24 * HOUR;

/** One download per key. An older copy is shown at once while a new one loads. */
async function keep<T extends object>(key: string, ttlMs: number, load: () => Promise<T>, minAgeMs = HOUR / 6, check?: CacheOptions<T>["check"]): Promise<Kept<T>> {
  const copy: Cached<T> = await cached(`${DATA_VERSION}:sweden:${key}`, ttlMs, load, { minAgeMs, failMs: HOUR / 30, swrMs: ttlMs * 6, shared: true, check });
  return { ...copy.data, fetchedAt: new Date(copy.savedAt).toISOString(), stale: copy.stale };
}

// --- Job ads -------------------------------------------------------------------------------------

/** How each property is recognised. An ad in English has the word "and" and no Swedish "och". */
const TRAIT_FILTER: Record<Trait, Omit<AdsFilter, "area">> = {
  english: { q: "-och and" },
  ai: { q: '"AI"' },
  senior: { q: "senior" },
  junior: { q: "junior" },
  remote: { remote: true },
  noExperience: { experience: false },
  clearance: { q: "säkerhetsprövning" },
};
const skillQuery = (skill: Skill) => (skill.includes(" ") ? `"${skill}"` : skill);

async function countAds(area: Area): Promise<AdsData> {
  // The three newest months that are over, next to the same three a year earlier.
  const until = addMonths(lastFullMonth(), 1);
  const now = { from: addMonths(until, -3), until };
  const past = { from: addMonths(until, -15), until: addMonths(until, -12) };
  const group = (g: string) => ({ area, group: g });
  const [open, recent, before, roles, skills, topics, traits] = await Promise.all([
    openAds({ area }),
    newAds({ area, ...now }),
    newAds({ area, ...past }),
    Promise.all(
      ROLES.map(async (r) => {
        const [all, ai, last, prev] = await Promise.all([openAds(group(r.group)), openAds({ ...group(r.group), q: '"AI"' }), newAds({ ...group(r.group), ...now }), newAds({ ...group(r.group), ...past })]);
        return { id: r.ssyk, open: all, ai, recent: last, before: prev };
      }),
    ),
    Promise.all(SKILLS.map(async (name) => ({ name, open: await openAds({ area, q: skillQuery(name) }) }))),
    Promise.all(AI_TOPICS.map(async ({ id, phrases }) => ({ id, open: await openAdsWithAny({ area }, phrases) }))),
    Promise.all(TRAITS.map(async (trait) => [trait, await openAds({ area, ...TRAIT_FILTER[trait] })] as const)),
  ]);
  return { open, month: `${addMonths(until, -1)}-01`, recent, before, roles, skills, topics, traits: Object.fromEntries(traits) as AdsData["traits"] };
}

/** The market does not lose four of five ads between two counts. A search that was understood differently does. */
function soundAds(loaded: AdsData, before?: AdsData): AdsData {
  if (!(loaded.open > 0) || !(loaded.recent > 0) || (before && loaded.open < before.open / 5)) throw new Error(`Arbetsförmedlingen counted ${loaded.open} ads`);
  return loaded;
}

export const getAds = (area: Area): Promise<AdsResponse> => keep(`ads:${area}:${lastFullMonth()}`, 6 * HOUR, () => countAds(area), undefined, soundAds);

export const PAGE = 20;
/** The service lists the first two thousand ads of a search at most. */
export const LAST_PAGE = 50;

export function getLatest({ area, role, trait, skill, page }: LatestQuery): Promise<LatestResponse> {
  const filter = trait ? TRAIT_FILTER[trait] : {};
  const q = [filter.q, skill && skillQuery(skill)].filter(Boolean).join(" ");
  return keep(`latest:${area}:${role ?? ""}:${trait ?? ""}:${skill ?? ""}:${page}`, HOUR / 2, async () => {
    // Several words are joined with "and" here, so the ad has to have all of them.
    const { total, hits } = await newestAds({ area, group: roleById(role)?.group, ...filter, q: q || undefined }, PAGE, page * PAGE);
    return {
      total: total.value,
      ads: hits.map((h) => ({
        id: h.id,
        title: h.headline?.trim() || "—",
        employer: h.employer?.name ?? "",
        place: h.workplace_address?.municipality ?? h.workplace_address?.region ?? "",
        published: h.publication_date.slice(0, 10),
        deadline: h.application_deadline?.slice(0, 10) ?? null,
        url: `https://arbetsformedlingen.se/platsbanken/annonser/${encodeURIComponent(h.id)}`,
      })),
    };
  }, HOUR / 60);
}

// --- Pay -----------------------------------------------------------------------------------------

const SPREAD = { mean: "000007CD", median: "000007CE", p10: "000007CF", p25: "000007CG", p75: "000007CH", p90: "000007CI" } as const;
const ALL_JOBS = "0000";

export const getPay = (): Promise<PayResponse> =>
  keep("pay", 3 * DAY, async () => {
    const jobs = ROLES.map((r) => r.ssyk);
    const [spread, region] = await Promise.all([
      fetchScb("TAB5932", { Sektor: "0", Yrke2012: [ALL_JOBS, ...jobs].join(","), Kon: "1+2", ContentsCode: Object.values(SPREAD).join(","), Tid: "top(2)" }),
      fetchScb("TAB5696", { Region: "SE,SE11", Sektor: "0", Yrke2012: jobs.join(","), Kon: "1+2", ContentsCode: "000007AS", Tid: "top(1)" }),
    ]);
    const [previous, year] = spread.times;
    const read = (job: string, what: keyof typeof SPREAD, at = year) => spread.at({ Yrke2012: job, ContentsCode: SPREAD[what], Tid: at });
    const rows = jobs.flatMap((id): PayRow[] => {
      const median = read(id, "median");
      if (median === null) return [];
      return [{
        id, median,
        p10: read(id, "p10"), p25: read(id, "p25"), p75: read(id, "p75"), p90: read(id, "p90"),
        mean: read(id, "mean"),
        meanBefore: read(id, "mean", previous),
        // The table by region has to be of the same year, or the two averages cannot be compared.
        meanStockholm: region.times[0] === year ? region.at({ Region: "SE11", Yrke2012: id }) : null,
      }];
    });
    if (rows.length === 0) throw new Error("SCB: no pay for IT occupations");
    return { year: Number(year), rows, all: read(ALL_JOBS, "median") };
  });

// --- Tax -----------------------------------------------------------------------------------------

const TAX = "https://skatteverket.entryscape.net/rowstore/dataset";
interface Rows {
  resultCount: number;
  results: Record<string, string>[];
}

const taxRows = (dataset: string, filter: Record<string, string>) => fetchJson<Rows>(`${TAX}/${dataset}?${new URLSearchParams(filter)}`, {}, 20_000);

/** The monthly tax table of the city of Stockholm for this year. */
export function getTax(): Promise<TaxResponse> {
  const year = new Date().getFullYear();
  return keep(`tax:${year}`, 7 * DAY, async () => {
    const city = await taxRows("c67b320b-ffee-4876-b073-dd9236cd2a99", { år: String(year), kommun: "STOCKHOLM", _limit: "100" });
    const rates = [...new Set(city.results.map((r) => Number(r["summa, exkl. kyrkoavgift"])))];
    if (rates.length !== 1 || !(rates[0] > 25 && rates[0] < 40)) throw new Error("Skatteverket: no single tax rate for Stockholm");
    const table = tableFor(rates[0]);
    const read = (offset: number) => taxRows("88320397-5c32-4c16-ae79-d36d95b17b95", { år: String(year), tabellnr: String(table), _limit: "500", _offset: String(offset) });
    const [first, second] = await Promise.all([read(0), read(500)]);
    const lines = [...first.results, ...second.results]
      .filter((r) => r["antal dgr"].startsWith("30"))
      .map((r): TaxLine => {
        const value = Number(r["kolumn 1"]);
        return { to: Number(r["inkomst t.o.m."]) || Number.MAX_SAFE_INTEGER, ...(r["antal dgr"] === "30%" ? { share: value } : { tax: value }) };
      })
      .sort((a, b) => a.to - b.to);
    if (lines.length < 300 || lines.some((l) => !Number.isFinite(l.tax ?? l.share))) throw new Error("Skatteverket: unknown layout of the tax table");
    return { year, table, rate: rates[0], lines };
  });
}

// --- Outlook by occupation -----------------------------------------------------------------------

const CHANCE: Record<string, Chance> = { stora: "good", medelstora: "medium", små: "small" };
const SUPPLY: Record<string, Supply> = { brist: "shortage", balans: "balance", överskott: "surplus", paradox: "paradox" };
const AHEAD: Record<string, Direction> = { öka: "up", "vara oförändrad": "same", minska: "down" };

interface Barometer {
  yb_yrke: string;
  yrkesomrade: string;
  lan: string;
  jobbmojligheter: string | null;
  rekryteringssituation: string | null;
  prognos: string | null;
  omgang: string;
}

/** Yrkesbarometern: how the Employment Service sees the chances in each occupation, twice a year. */
export const getOutlook = (): Promise<OutlookResponse> =>
  keep("outlook", 7 * DAY, async () => {
    const all = await fetchJson<Barometer[]>("https://data.arbetsformedlingen.se/prognoser/yrkesbarometer.json", {}, 30_000);
    const it = all.filter((r) => r.yrkesomrade === "Data/IT");
    const read = (county: string) =>
      ROLES.flatMap(({ ssyk: id, outlook }): OutlookRow[] => {
        const row = it.find((r) => r.lan === county && r.yb_yrke === outlook);
        const chance = row?.jobbmojligheter && CHANCE[row.jobbmojligheter];
        if (!row || !chance) return [];
        return [{ id, chance, supply: SUPPLY[row.rekryteringssituation ?? ""] ?? null, ahead: AHEAD[row.prognos ?? ""] ?? null }];
      });
    const stockholm = read("01");
    if (stockholm.length === 0) throw new Error("Arbetsförmedlingen: no outlook for IT");
    return { round: it[0].omgang, stockholm, sweden: read("00") };
  }, 6 * HOUR);

// --- Companies that use AI -----------------------------------------------------------------------

export const getAiUse = (): Promise<AiUseResponse> =>
  keep("ai-use", 3 * DAY, async () => {
    const table = await fetchScb("TAB6991", { Andamal: "A00", Redovisningsgrupp: AI_GROUPS.map((g) => g.code).join(","), ContentsCode: "000008UG", Tid: "top(1)" });
    const rows = AI_GROUPS.flatMap(({ id, code }) => {
      const share = table.at({ Redovisningsgrupp: code });
      return share === null ? [] : [{ id, share }];
    });
    if (rows.length === 0) throw new Error("SCB: no figures on AI use");
    return { year: Number(table.times[0]), rows };
  });
