#!/usr/bin/env node
/**
 * Draws public/preview.jpg, the picture of a shared link. The curves are real series from a
 * running hub, shown without numbers. Run it again only to change the design:
 *   npm start            in one terminal
 *   npm run preview      in another
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { BASE } from "./lib.mjs";

const WIDTH = 1200;
const HEIGHT = 630;
const FONT = readFileSync("node_modules/next/dist/next-devtools/server/font/geist-latin.woff2").toString("base64");
const LOGO = "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z";

/** Cards of the picture: column, place in it, form, colour, series and how many of its last values. */
const CARDS = [
  { column: 0, row: 0, form: "bars", color: "#a78bfa", ids: ["ai_investment.world"], last: 11 },
  { column: 0, row: 1, form: "area", color: "#60a5fa", ids: ["copper_london.world"], last: 130 },
  { column: 0, row: 2, form: "lines", color: "#2dd4bf", second: "#f472b6", ids: ["cpi.us", "cpi.eu"], last: 110 },
  { column: 1, row: 0, form: "area", color: "#4ade80", ids: ["world_trade.world"], last: 150 },
  { column: 1, row: 1, form: "cells", color: "#fb923c", ids: ["gpr.world"], last: 60 },
  { column: 1, row: 2, form: "area", color: "#fbbf24", ids: ["unemployment.eu"], last: 200 },
];
const CARD = { width: 292, height: 204, gap: 22, left: 652, top: [-58, 24], pad: 26 };

const wanted = [...new Set(CARDS.flatMap((card) => card.ids))];
const { series } = await (await fetch(`${BASE}/api/series?ids=${wanted.join(",")}`)).json();
const valuesOf = (id, last) => {
  const observations = series[id]?.observations;
  if (!observations?.length) throw new Error(`${id} has no data`);
  return observations.slice(-last).map(([, value]) => value);
};

function chart({ form, color, second, ids, last }) {
  const lists = ids.map((id) => valuesOf(id, last));
  const all = lists.flat();
  const low = form === "bars" ? 0 : Math.min(...all);
  const share = (value) => (value - low) / (Math.max(...all) - low);
  const width = CARD.width - 2 * CARD.pad;
  const height = CARD.height - 2 * CARD.pad;
  const id = ids[0].replace(/\W/g, "");
  if (form === "bars") {
    const step = width / lists[0].length;
    return lists[0].map((v, i) => `<rect x="${i * step}" y="${height * (1 - share(v))}" width="${step - 6}" height="${height * share(v)}" rx="4" fill="${color}" opacity="${0.45 + (0.55 * i) / lists[0].length}"/>`).join("");
  }
  if (form === "cells") {
    const columns = 10;
    const size = width / columns;
    return lists[0].map((v, i) => `<rect x="${(i % columns) * size}" y="${Math.floor(i / columns) * size}" width="${size - 5}" height="${size - 5}" rx="4" fill="${color}" opacity="${(0.14 + 0.86 * Math.sqrt(share(v))).toFixed(2)}"/>`).join("");
  }
  return lists.map((list, n) => {
    const stroke = n === 0 ? color : second;
    const points = list.map((v, i) => `${((i / (list.length - 1)) * width).toFixed(1)},${(height * (1 - share(v))).toFixed(1)}`);
    const [x, y] = points.at(-1).split(",");
    const fill = form === "area" ? `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".42"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient><path d="M${points.join("L")}L${width},${height}L0,${height}Z" fill="url(#${id})"/>` : "";
    return `${fill}<polyline points="${points.join(" ")}" fill="none" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="12" fill="${stroke}" opacity=".25"/><circle cx="${x}" cy="${y}" r="6" fill="${stroke}"/>`;
  }).join("");
}

const cards = CARDS.map((card) => {
  const x = CARD.left + card.column * (CARD.width + CARD.gap);
  const y = CARD.top[card.column] + card.row * (CARD.height + CARD.gap);
  return `<g transform="translate(${x} ${y})"><rect width="${CARD.width}" height="${CARD.height}" rx="22" fill="#111a2b" stroke="#2a3b56" stroke-width="1.5"/><g transform="translate(${CARD.pad} ${CARD.pad})">${chart(card)}</g></g>`;
}).join("");

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Geist; src: url(data:font/woff2;base64,${FONT}); font-weight: 100 900; }
body { margin: 0; background: #0b1220; }
text { font-family: Geist; }
</style><svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
<defs>
<radialGradient id="blue" cx=".08" cy=".1" r=".75"><stop stop-color="#2f62cb" stop-opacity=".38"/><stop offset="1" stop-color="#2f62cb" stop-opacity="0"/></radialGradient>
<radialGradient id="violet" cx=".55" cy="1.1" r=".6"><stop stop-color="#7c3aed" stop-opacity=".26"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/></radialGradient>
<linearGradient id="edge" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#0b1220" stop-opacity=".7"/><stop offset=".2" stop-color="#0b1220" stop-opacity="0"/><stop offset=".8" stop-color="#0b1220" stop-opacity="0"/><stop offset="1" stop-color="#0b1220" stop-opacity=".7"/></linearGradient>
</defs>
<rect width="100%" height="100%" fill="#0b1220"/>
${cards}
<rect x="${CARD.left - 4}" width="${WIDTH - CARD.left + 4}" height="100%" fill="url(#edge)"/>
<rect width="100%" height="100%" fill="url(#blue)"/><rect width="100%" height="100%" fill="url(#violet)"/>
<g transform="translate(72 150)"><rect width="104" height="104" rx="26" fill="#1c3a70" stroke="#3d66b0" stroke-width="1.5"/><path transform="translate(20 20) scale(2.667)" d="${LOGO}" fill="#5b9dff" fill-opacity=".3" stroke="#9cc3ff" stroke-width="2" stroke-linejoin="round"/></g>
<text x="68" y="368" font-size="90" font-weight="600" letter-spacing="-3.6" fill="#f1f5fd">Personal Hub</text>
<text x="72" y="436" font-size="42" font-weight="400" letter-spacing="-.6" fill="#a9b9d6">Global Intelligence</text>
</svg>`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "public/preview.jpg", quality: 92 });
await browser.close();
