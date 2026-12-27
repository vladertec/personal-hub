import "server-only";
import { shareOfViews } from "@/lib/data/luxury";
import type { Observation } from "@/lib/types";
import { fetchJson } from "../http";

/** Second-hand luxury bag prices, weekly. The publisher shows this same history on its own page. */
export async function fetchBagPrices(): Promise<Observation[]> {
  const { points } = await fetchJson<{ points: { date: string; close: number }[] }>("https://pricingculture.com/api/history?uuid=qlxy8s93ff103uuvt5r9voh8plio0nz3&range=max");
  return points.map((p): Observation => [p.date.slice(0, 10), p.close]).filter(([, v]) => v > 0).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

const VIEWS = "https://wikimedia.org/api/rest_v1/metrics/pageviews";
const HEADERS = { "User-Agent": "personal-hub/1.0" };
/** Before this month some brands had another main page, so older numbers are not comparable. */
const FIRST = "20230101";

const BRANDS = ["hermes", "vuitton", "chanel", "gucci", "dior"] as const;
export type Brand = (typeof BRANDS)[number];

/** The page of each house, in the same order as BRANDS. Editions with many luxury buyers. */
const PAGES: Record<string, string[]> = {
  en: ["Hermès", "Louis_Vuitton", "Chanel", "Gucci", "Dior"],
  fr: ["Hermès_International", "Louis_Vuitton_Malletier", "Chanel", "Gucci", "Christian_Dior_SE"],
  ja: ["エルメス", "ルイ・ヴィトン", "シャネル", "グッチ", "ディオール"],
};

export const viewsOf = async (path: string): Promise<Observation[]> => {
  const until = `${new Date().toISOString().slice(0, 7).replace("-", "")}0100`;
  const { items } = await fetchJson<{ items: { timestamp: string; views: number }[] }>(`${VIEWS}/${path}/monthly/${FIRST}00/${until}`, { headers: HEADERS });
  return items.map((x) => [`${x.timestamp.slice(0, 4)}-${x.timestamp.slice(4, 6)}-01`, x.views]);
};

/**
 * How often people open the pages of the five brands. The service answers about
 * twenty requests a minute, so they go one after another, and `load` should keep
 * each answer: after a refusal the next attempt then continues where this one stopped.
 */
export async function brandInterest(load: (path: string) => Promise<Observation[]>): Promise<Record<string, Observation[]>> {
  const totals: Observation[][] = [];
  const views: Observation[][][] = BRANDS.map(() => []);
  for (const [lang, pages] of Object.entries(PAGES)) {
    totals.push(await load(`aggregate/${lang}.wikipedia/all-access/user`));
    for (const [i, page] of pages.entries()) views[i].push(await load(`per-article/${lang}.wikipedia/all-access/user/${encodeURIComponent(page)}`));
  }
  return { together: shareOfViews(views.flat(), totals), ...Object.fromEntries(BRANDS.map((brand, i) => [brand, shareOfViews(views[i], totals)])) };
}
