#!/usr/bin/env node
/**
 * Writes the number of shares of every company in the AI index into
 * src/data/ai-shares.json, from a running server. Once or twice a year is enough.
 *   npm run ai:shares
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE } from "./lib.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = await readFile(path.join(ROOT, "src/workspaces/world-statistics/config/aiIndex.ts"), "utf8");
const symbols = [...new Set([...config.slice(config.indexOf("AI_INDEX:"), config.indexOf("AI_INDEX_FROM")).matchAll(/"([A-Z0-9.]+)"/g)].map((m) => m[1]))];

const { items } = await (await fetch(`${BASE}/api/market?region=world&period=1d`)).json();
const bySymbol = new Map(items.map((i) => [i.symbol, i]));
const millions = {};
const missing = [];
for (const symbol of symbols) {
  const item = bySymbol.get(symbol);
  if (item?.marketCap && item.price) millions[symbol] = Number((item.marketCap / item.price / 1e6).toPrecision(5));
  else missing.push(symbol);
}
if (missing.length > 0) {
  console.error(`No share count for ${missing.join(", ")}. The file was not changed.`);
  process.exit(1);
}
await writeFile(path.join(ROOT, "src/data/ai-shares.json"), `${JSON.stringify({ updated: new Date().toISOString().slice(0, 10), source: "Yahoo Finance: market value divided by price", millions }, null, 2)}\n`);
console.log(`${symbols.length} companies written.`);
