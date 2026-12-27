#!/usr/bin/env node
/**
 * Counts the Swedish IT job ads of every closed month and saves them to src/data/sweden-ads.json.
 * The hub counts the months after that itself. Run it once or twice a year:
 *   npm run sweden:ads
 */
import { writeFile } from "node:fs/promises";

const ARCHIVE = "https://historical.api.jobtechdev.se/search";
const IT_FIELD = "apaJ_2ja_LuF";
const DEVELOPERS = "DJh5_yyF_hEM";
const STOCKHOLM_COUNTY = "CifL_Rzy_Mku";
/** Older ads carry no county. */
const FIRST = { sweden: "2016-01", stockholm: "2020-04" };
const WORDS_FROM = "2021-01";
/** An ad is open for half a year at most. The archive holds an ad only after it has closed. */
const OPEN_MONTHS = 9;

const add = (month, by) => {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
};
const through = add(new Date().toISOString().slice(0, 7), -OPEN_MONTHS);

async function count(month, area, extra) {
  const query = new URLSearchParams({ limit: "0", "published-after": `${month}-01T00:00:00`, "published-before": `${add(month, 1)}-01T00:00:00`, ...extra });
  if (!query.has("occupation-group")) query.set("occupation-field", IT_FIELD);
  if (area === "stockholm") query.set("region", STOCKHOLM_COUNTY);
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${ARCHIVE}?${query}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (res?.ok) return (await res.json()).total.value;
    if (attempt === 3) throw new Error(`${month} ${area}: HTTP ${res?.status}`);
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
}

const MEASURES = [{}, { "occupation-group": DEVELOPERS }, { q: '"AI"' }, { q: "senior" }, { q: "junior" }];
const out = { updated: new Date().toISOString().slice(0, 10), through, columns: ["all", "developers", "ai", "senior", "junior"], sweden: {}, stockholm: {} };
for (const area of ["sweden", "stockholm"]) {
  for (let month = FIRST[area]; month <= through; month = add(month, 1)) {
    out[area][month] = await Promise.all(MEASURES.map((m) => (m.q && month < WORDS_FROM ? null : count(month, area, m))));
  }
}
const lines = (area) => Object.entries(out[area]).map(([m, row]) => `    "${m}": ${JSON.stringify(row)}`).join(",\n");
await writeFile(
  new URL("../src/data/sweden-ads.json", import.meta.url),
  `{\n  "updated": "${out.updated}",\n  "through": "${through}",\n  "columns": ${JSON.stringify(out.columns)},\n  "sweden": {\n${lines("sweden")}\n  },\n  "stockholm": {\n${lines("stockholm")}\n  }\n}\n`,
);
console.log(`Months through ${through} saved: ${Object.keys(out.sweden).length} for Sweden, ${Object.keys(out.stockholm).length} for Stockholm.`);
