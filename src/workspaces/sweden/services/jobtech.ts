import "server-only";
import { fetchJson } from "@/lib/server/http";
import type { Observation } from "@/lib/types";
import base from "@/data/sweden-ads.json";
import { IT_FIELD, STOCKHOLM_COUNTY, type Area } from "../config/ads";
import { addMonths, lastFullMonth, monthsBetween } from "../domain/months";

/*
 * Job ads of the Swedish Public Employment Service (Platsbanken), open data, no key.
 * Its two services do not overlap: one holds the ads that are open now, the other
 * those that have closed. The ads published in a month are therefore the sum of both;
 * the archive alone would show every recent month as a slump.
 */
const OPEN = "https://jobsearch.api.jobtechdev.se/search";
const CLOSED = "https://historical.api.jobtechdev.se/search";

export interface AdsFilter {
  area: Area;
  /** An occupation group. Without it all of IT. */
  group?: string;
  q?: string;
  remote?: boolean;
  experience?: boolean;
  /** First month and the month after the last, as YYYY-MM. */
  from?: string;
  until?: string;
}

interface Reply<T> {
  total: { value: number };
  hits: T[];
}

function ask<T>(service: string, f: AdsFilter, page: { limit: number; offset?: number; sort?: string }, fields: string): Promise<Reply<T>> {
  const query = new URLSearchParams({ [f.group ? "occupation-group" : "occupation-field"]: f.group ?? IT_FIELD, limit: String(page.limit) });
  if (page.offset) query.set("offset", String(page.offset));
  if (page.sort) query.set("sort", page.sort);
  if (f.area === "stockholm") query.set("region", STOCKHOLM_COUNTY);
  if (f.q) query.set("q", f.q);
  if (f.remote) query.set("remote", "true");
  if (f.experience === false) query.set("experience", "false");
  if (f.from) query.set("published-after", `${f.from}-01T00:00:00`);
  if (f.until) query.set("published-before", `${f.until}-01T00:00:00`);
  return fetchJson<Reply<T>>(`${service}?${query}`, { headers: { accept: "application/json", "X-Fields": fields } }, 15_000);
}

const count = async (service: string, f: AdsFilter) => {
  const { total } = await ask<never>(service, f, { limit: 0 }, "total{value}");
  if (typeof total?.value !== "number") throw new Error("Platsbanken: no total");
  return total.value;
};

export const openAds = (f: AdsFilter) => count(OPEN, f);
export const newAds = async (f: AdsFilter) => (await Promise.all([count(CLOSED, f), count(OPEN, f)])).reduce((a, b) => a + b);

/** Open ads with at least one of the phrases. The service has no "or" for phrases, so the ads are matched by number. */
export async function openAdsWithAny(f: AdsFilter, phrases: string[]): Promise<number> {
  const found = new Set<string>();
  await Promise.all(
    phrases.map(async (q) => {
      for (let offset = 0; ; offset += 100) {
        const { total, hits } = await ask<{ id: string }>(OPEN, { ...f, q }, { limit: 100, offset }, "total{value},hits{id}");
        for (const { id } of hits) found.add(id);
        if (hits.length === 0 || offset + 100 >= Math.min(total.value, 2000)) return;
      }
    }),
  );
  return found.size;
}

export interface Hit {
  id: string;
  headline: string | null;
  webpage_url: string;
  publication_date: string;
  application_deadline: string | null;
  employer: { name: string | null };
  workplace_address: { municipality: string | null; region: string | null };
}
const HIT = "total{value},hits{id,headline,webpage_url,publication_date,application_deadline,employer{name},workplace_address{municipality,region}}";
export const newestAds = (f: AdsFilter, limit: number, offset: number) => ask<Hit>(OPEN, f, { limit, offset, sort: "pubdate-desc" }, HIT);

/** What is counted for every month. The file and the table below share this order. */
const MEASURES: [name: string, filter: Pick<AdsFilter, "group" | "q">][] = [
  ["all", {}],
  ["developers", { group: "DJh5_yyF_hEM" }],
  ["ai", { q: '"AI"' }],
  ["senior", { q: "senior" }],
  ["junior", { q: "junior" }],
];
/** Ads of earlier years often came into the archive without their text, so words are counted from here on. */
const WORDS_FROM = "2021-01";
const isWord = (name: string) => name === "ai" || name === "senior" || name === "junior";

interface Base {
  through: string;
  stockholm: Record<string, (number | null)[]>;
  sweden: Record<string, (number | null)[]>;
}

/**
 * Monthly numbers of new IT ads. Months in which no ad can still be open are kept in
 * a file (`npm run sweden:ads`), so only the last ones are counted again every day.
 */
export async function fetchItAds(area: Area): Promise<Record<string, Observation[]>> {
  const file = base as Base;
  const rows = new Map(Object.entries(file[area]));
  const months = monthsBetween(addMonths(file.through, 1), lastFullMonth());
  const counted = await Promise.all(months.map((from) => Promise.all(MEASURES.map(([, filter]) => newAds({ area, from, until: addMonths(from, 1), ...filter })))));
  months.forEach((month, i) => rows.set(month, counted[i]));

  const table: Record<string, Observation[]> = {};
  MEASURES.forEach(([name], i) => {
    table[name] = [...rows].flatMap(([month, row]): Observation[] => {
      const value = row[i];
      if (value === null || !row[0] || (isWord(name) && month < WORDS_FROM)) return [];
      return [[`${month}-01`, isWord(name) ? Number(((value / row[0]) * 100).toFixed(2)) : value]];
    });
  });
  return table;
}
