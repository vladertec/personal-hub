#!/usr/bin/env node
/**
 * Saves a compact copy of every series into data/snapshots. The copies ship with
 * a deployment and answer only when a publisher, its mirror and every cache have
 * failed; the page then says the data is an older copy.
 *   npm run snapshot                 all series, from a running server
 *   npm run snapshot -- gscpi        only ids that contain this text
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eachSeries, listIds } from "./lib.mjs";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "snapshots");
/** A long daily series keeps its last two years daily and one point a week before that. */
const DAILY_LIMIT = 1500;
const DAILY_TAIL = 730;
const WEEK = 7 * 86_400_000;

/** Publishers whose numbers may be shown but not handed on. Their series ship without a copy. */
const NOT_OURS_TO_SHARE = [
  /^raw:yahoo:/,
  /^raw:bag_prices:/, // Pricing Culture
  /^raw:owid:.*private-investment-in-artificial-intelligence/, // Quid
  /^raw:fred:.*"(BAMLH|BAMLE|VIXCLS|UMCSENT|BAA10Y|MORTGAGE30US)/, // ICE, Cboe, University of Michigan, Moody's, Freddie Mac
];

const filters = process.argv.slice(2);
const fileOf = (id) => `${createHash("sha1").update(id).digest("hex").slice(0, 20)}.json`;
const round = (value) => Number(value.toPrecision(7));

function thin(observations) {
  if (observations.length <= DAILY_LIMIT) return observations;
  const cut = observations.length - DAILY_TAIL;
  const weekly = new Map();
  for (const point of observations.slice(0, cut)) weekly.set(Math.floor((Date.parse(point[0]) + 3 * 86_400_000) / WEEK), point);
  return [...weekly.values(), ...observations.slice(cut)];
}

await mkdir(DIR, { recursive: true });
const written = new Set();
const skipped = [];
let bytes = 0;
const jobs = [];
await eachSeries(await listIds(filters), (name, series) => {
  if (series && NOT_OURS_TO_SHARE.some((rule) => rule.test(series.id))) return;
  // A copy of an old copy would hide how old the numbers are.
  if (!series?.observations?.length || series.stale) return void skipped.push(name);
  const file = fileOf(series.id);
  if (written.has(file)) return;
  written.add(file);
  const text = JSON.stringify({ id: series.id, savedAt: series.fetchedAt, observations: thin(series.observations).map(([d, v]) => [d, round(v)]) });
  bytes += text.length;
  jobs.push(writeFile(path.join(DIR, file), text));
});
await Promise.all(jobs);

// After a full run, copies of series that no longer exist are dropped.
let removed = 0;
if (filters.length === 0 && skipped.length === 0) {
  for (const file of await readdir(DIR)) {
    if (file.endsWith(".json") && !written.has(file)) {
      await rm(path.join(DIR, file));
      removed++;
    }
  }
}
console.log(`${written.size} copies written (${(bytes / 1e6).toFixed(1)} MB), ${removed} old ones removed.`);
if (skipped.length > 0) console.log(`Not copied, no current answer: ${skipped.join(", ")}`);
