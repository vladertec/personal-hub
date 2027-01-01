#!/usr/bin/env node
/**
 * Opens every page of a running hub in the installed Chrome and walks through what a visitor does.
 *   npm run build && npm start      in one terminal
 *   npm run e2e                     in another; HUB_URL points it at another address
 * The login has a test of its own: npm run e2e:door
 */
import { chromium } from "playwright-core";
import { BASE, sessionCookie } from "./lib.mjs";

/** The phone has the height that is left between the bars of its browser. */
const SIZES = { phone: [390, 664], small: [320, 640], sideways: [844, 390], tablet: [768, 1024], laptop: [1280, 800], large: [2560, 1440], uhd: [3840, 2160] };
/** Pages that are lists by design. Every other page opens with a chart. */
const LISTS = ["world-statistics/overview", "sweden/vacancies", "sweden/guide"];
/** Pages of plain text, which ask for no data. */
const TEXTS = ["/sweden/guide"];
const WORKERS = 6;

const failures = [];
let passed = 0;
const check = (ok, name, detail = "") => (ok ? passed++ : failures.push(`${name}${detail && `: ${detail}`}`));

const browser = await chromium.launch({ channel: "chrome", headless: true });

async function open(path, { size = "laptop", lang = "uk", theme = "dark", offline = false } = {}) {
  const [width, height] = SIZES[size];
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1024, isMobile: width < 1024, reducedMotion: "reduce" });
  await context.addCookies([{ name: "ph.lang", value: lang, url: BASE }, { ...sessionCookie(), url: BASE }]);
  await context.addInitScript((t) => localStorage.getItem("ph.theme") ?? localStorage.setItem("ph.theme", t), theme);
  await context.addInitScript(inVisit);
  const page = await context.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && !(offline && /Failed to load resource/.test(m.text())) && page.errors.push(m.text()));
  page.asked = [];
  page.on("request", (r) => r.url().includes("/api/") && page.asked.push(r.url().slice(BASE.length)));
  if (offline) await page.route("**/api/**", (route) => route.abort());
  page.status = (await page.goto(BASE + path)).status();
  await settled(page);
  return page;
}

/** As if the visit had started on another page. A new one opens the first page, which the test of the login checks. */
function inVisit() {
  sessionStorage.setItem("ph.visit", "1");
  localStorage.setItem("ph.seen", String(Date.now()));
}

const settled = async (page) => {
  await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => undefined);
  await page.waitForTimeout(250);
};
const main = (page) => page.locator("main").innerText();
/** The big number over the main chart. */
const reading = async (page) => (await page.locator("main .text-3xl, main .text-2xl").first().innerText()).trim();

/** How much of the page jumped while it loaded. Up to 0.1 counts as good. */
const jumped = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        let sum = 0;
        new PerformanceObserver((list) => list.getEntries().forEach((e) => e.hadRecentInput || (sum += e.value))).observe({ type: "layout-shift", buffered: true });
        setTimeout(() => resolve(sum), 100);
      }),
  );

async function links(path, scope) {
  const page = await open(path);
  const found = await page.locator(scope).evaluateAll((list) => list.map((a) => a.getAttribute("href")));
  await page.context().close();
  return found;
}

/** Every page: it answers, says something, fits its screen and has its chart in sight. */
async function visit(path, options) {
  const page = await open(path, options);
  const name = `${path} ${options.size} ${options.lang} ${options.theme}`;
  const seen = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.querySelector("h1")?.textContent ?? "",
    robots: document.querySelector('meta[name="robots"]')?.content ?? "",
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    // The first chart of the page: where it starts and ends.
    chart: [...document.querySelectorAll("main canvas, main .chart-hero, main [data-chart]")].map((c) => c.getBoundingClientRect()).map((r) => [r.top, r.bottom]).sort((a, b) => a[0] - b[0])[0] ?? [Infinity, Infinity],
    canvas: document.querySelector("main canvas")?.getBoundingClientRect().bottom ?? 0,
    bar: document.querySelector("body > nav")?.getBoundingClientRect().top || Infinity,
    text: document.querySelector("main").innerText,
    unused: Object.keys(window.__early ?? {}),
  }));
  const twice = page.asked.filter((url, i) => page.asked.indexOf(url) < i);
  check(page.status === 200, name, `status ${page.status}`);
  check(seen.lang === options.lang && seen.title.length > 1, name, `language ${seen.lang}, title "${seen.title}"`);
  check(seen.robots.includes("noindex"), name, "may be indexed");
  check(seen.over <= 0, name, `${seen.over} px wider than the screen`);
  check(!/\bundefined\b|\bNaN\b|\[object/.test(seen.text), name, "shows undefined or NaN");
  check(!/FRED® API|did not answer|older copies/.test(seen.text), name, "shows service notes outside the hints");
  check(page.errors.length === 0, name, page.errors[0]);
  const jump = await jumped(page);
  check(jump <= 0.1, name, `jumps by ${jump.toFixed(2)} while it loads`);
  check(seen.unused.length === 0 && twice.length === 0, name, `asks for nothing with ${seen.unused}, asks twice for ${twice}`);
  if (!LISTS.some((list) => path.endsWith(list))) {
    const screen = SIZES[options.size][1];
    // A phone held sideways shows little under its bars. There the choice of a model starts with the answer, its chart follows.
    const sideways = options.size === "sideways";
    if (!sideways || !path.endsWith("benchmarks/choose")) check(seen.chart[0] < screen * (sideways ? 0.9 : 0.75), name, `chart starts at ${seen.chart[0]}`);
    if (["laptop", "large"].includes(options.size)) check(seen.chart[1] <= screen, name, `chart ends at ${seen.chart[1]}, below the first screen`);
    // Half a line of dates may touch the bar, a curve may not.
    if (options.size === "phone") check(seen.canvas <= seen.bar + 40, name, `chart ends ${Math.round(seen.canvas - seen.bar)} px under the bar`);
  }
  await page.context().close();
}

const press = async (page, group, index) => {
  const button = page.locator(`main [role=group][aria-label="${group}"]`).first().locator("button").nth(index);
  await button.click();
  await settled(page);
  return (await button.innerText()).trim();
};

const flows = {
  "The AI index keeps its value while the map grows and changes its window": async (check) => {
    const page = await open("/world-statistics/technology", { lang: "en" });
    const before = await reading(page);
    await page.getByRole("button", { name: /^Load \d+ more/ }).click();
    await settled(page);
    check((await reading(page)) === before, "changed after more companies were loaded");
    await page.locator('main [role=group][aria-label="Period"]').nth(1).locator("button").first().click();
    await settled(page);
    check((await reading(page)) === before, "changed with the window of the map");
    await press(page, "Period", 0);
    check(/range=/.test(page.url()) && (await reading(page)) !== before, "did not follow its own window");
    return page;
  },
  "A region and an indicator can be chosen, and the address remembers them": async (check) => {
    const page = await open("/world-statistics/prices", { lang: "en" });
    await press(page, "Region", 1);
    check(page.url().includes("region=us"), page.url());
    check((await page.locator("main h2").first().innerText()).includes("United States"), "the title does not name the region");
    await page.locator("main ul button").nth(1).click();
    await settled(page);
    check(page.url().includes("indicator="), page.url());
    const text = await reading(page);
    await page.reload();
    await settled(page);
    check((await reading(page)) === text, "lost after a reload");
    return page;
  },
  "Every metal has its price, its chart and a place in the comparison": async (check) => {
    const page = await open("/world-statistics/metals", { lang: "en" });
    const tiles = page.locator("main button[aria-pressed]").filter({ hasText: /\d%/ });
    check((await tiles.count()) === 11, `${await tiles.count()} tiles`);
    const first = await reading(page);
    await tiles.filter({ hasText: "Nickel" }).click();
    await settled(page);
    check(page.url().includes("indicator=nickel") && (await reading(page)) !== first, "the tile did not open its metal");
    check((await page.locator("main h2").first().innerText()).includes("Nickel"), "the chart names another metal");
    return page;
  },
  "Search engines are kept out, and a phone may keep the hub on its home screen": async (check) => {
    const page = await open("/world-statistics/overview", { lang: "en" });
    for (const path of ["/world-statistics/overview", "/robots.txt", "/api/pulse", "/preview.jpg", "/logos/btc.svg"]) {
      const header = (await page.request.get(BASE + path)).headers()["x-robots-tag"] ?? "";
      check(/noindex.*nofollow/.test(header), `${path} says "${header}"`);
    }
    const manifest = await page.evaluate(async () => {
      const link = document.querySelectorAll('link[rel="manifest"]');
      return { count: link.length, credentials: link[0].crossOrigin, body: await (await fetch(link[0].href)).json() };
    });
    check(manifest.count === 1 && manifest.credentials === "use-credentials" && manifest.body.start_url === "/", JSON.stringify(manifest));
    return page;
  },
  "A company outside the first list can be found and opened": async (check) => {
    const page = await open("/world-statistics/markets", { lang: "en" });
    await page.locator("main input[type=search]").fill("volvo car");
    await settled(page);
    const hit = page.locator("main input[type=search] >> xpath=../.. >> ul button").first();
    check((await hit.innerText()).toLowerCase().includes("volvo"), "not found");
    await hit.click();
    await settled(page);
    check((await page.getByRole("dialog").innerText()).toLowerCase().includes("volvo"), "no details");
    return page;
  },
  "Language and theme change at once and stay": async (check) => {
    const page = await open("/crypto-intelligence/overview", { lang: "uk" });
    await page.getByRole("button", { name: /English/ }).click();
    await settled(page);
    check((await page.locator("html").getAttribute("lang")) === "en", "still not English");
    const dark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));
    const before = await dark();
    await page.getByRole("button", { name: "Light", exact: true }).click();
    check(before && !(await dark()), "still dark");
    await page.reload();
    await settled(page);
    check((await page.locator("html").getAttribute("lang")) === "en" && !(await dark()), "forgotten after a reload");
    return page;
  },
  "A phone gets around with the bar below and the menu": async (check) => {
    const page = await open("/world-statistics/jobs", { size: "phone", lang: "en" });
    await page.locator("nav a[href^='/crypto-intelligence']:visible").last().click();
    await page.waitForURL("**/crypto-intelligence/**");
    await page.locator("header button").first().click();
    await page.locator("a[href='/crypto-intelligence/mood']:visible").click();
    await page.waitForURL("**/crypto-intelligence/mood");
    await settled(page);
    await page.locator("nav a[href^='/world-statistics']:visible").last().click();
    await page.waitForURL("**/world-statistics/**");
    check(page.url().endsWith("/jobs"), `came back to ${page.url()}`);
    return page;
  },
  "The menu opens without a frame around its close button, and the keyboard still finds it": async (check) => {
    const page = await open("/world-statistics/jobs", { size: "phone", lang: "en" });
    const close = page.locator("dialog button").first();
    const frame = () => close.evaluate((el) => getComputedStyle(el).outlineStyle !== "none");
    await page.locator("header button").first().click();
    check((await close.isVisible()) && !(await frame()), "a frame is drawn as soon as the menu opens");
    await page.keyboard.press("Tab");
    check((await close.evaluate((el) => el === document.activeElement)) && (await frame()), "Tab does not lead to the button, or does not show it");
    await page.keyboard.press("Enter");
    check(!(await close.isVisible()), "Enter does not close the menu");
    await page.locator("header button").first().click();
    await page.keyboard.press("Escape");
    check(!(await close.isVisible()), "Escape does not close the menu");
    return page;
  },
  "A new visitor starts in English in every country, and a choice stays": async (check) => {
    const context = await browser.newContext({ locale: "uk-UA", viewport: { width: 1280, height: 800 } });
    await context.addCookies([{ ...sessionCookie(), url: BASE }]);
    const page = await context.newPage();
    page.errors = [];
    const lang = () => page.locator("html").getAttribute("lang");
    await page.goto(`${BASE}/world-statistics/overview`);
    await settled(page);
    check((await lang()) === "en", `starts in ${await lang()}`);
    await page.getByRole("button", { name: /Українська/ }).click();
    await settled(page);
    await page.goto(`${BASE}/sweden/overview`);
    await settled(page);
    check((await lang()) === "uk", `turned to ${await lang()} on the next page`);
    return page;
  },
  "The top bar is larger where fingers use it": async (check) => {
    const page = await open("/world-statistics/jobs", { size: "tablet", lang: "ru" });
    const sizes = () => page.evaluate(() => [document.querySelector("header"), document.querySelector("header button[aria-busy]")].map((el) => el.getBoundingClientRect().height));
    const [bar, button] = await sizes();
    check(bar === 64 && button >= 44, `tablet: bar ${bar}, button ${button}`);
    await page.setViewportSize({ width: 1280, height: 800 });
    check((await sizes())[0] === 60, `laptop: bar ${(await sizes())[0]}`);
    return page;
  },
  "A figure on the world pages that is not the world's says whose it is": async (check) => {
    let page;
    for (const [path, count, places] of [["prices", 6, ["G20", "United States", "Advanced economies"]], ["risk", 5, ["Emerging markets", "Advanced economies"]], ["trade", 7, ["Suez Canal", "Europe"]]]) {
      await page?.context().close();
      page = await open(`/world-statistics/${path}`, { lang: "en" });
      const cards = await page.locator("main li button[aria-pressed]").allInnerTexts();
      check(cards.length === count, `${path}: ${cards.length} cards`);
      for (const place of places) check(cards.some((text) => text.includes(place)), `${path}: no card names ${place}`);
    }
    return page;
  },
  "The world today opens with the short card, and its areas lead further": async (check) => {
    for (const [size, lang, limit] of [["small", "ru", 170], ["phone", "uk", 170], ["tablet", "uk", 150]]) {
      const narrow = await open("/world-statistics/overview", { size, lang });
      const { height, spill, tiles } = await narrow.evaluate(() => {
        const card = document.querySelector("main section");
        const links = [...card.querySelectorAll("li a")];
        return { height: card.getBoundingClientRect().height, tiles: links.length, spill: links.filter((a) => [...a.children].some((el) => !el.classList.contains("sr-only") && el.getBoundingClientRect().width > a.clientWidth)).length };
      });
      check(height <= limit && tiles === 10 && spill === 0, `${size}, ${lang}: ${height} px high, ${tiles} tiles, ${spill} words wider than their tile`);
      await narrow.context().close();
    }
    const page = await open("/world-statistics/overview", { lang: "en" });
    check((await page.locator("main h2").first().innerText()).includes("In one minute"), `starts with "${await page.locator("main h2").first().innerText()}"`);
    const link = page.locator("main section").first().locator("a").first();
    const href = await link.getAttribute("href");
    await link.click();
    await page.waitForURL(`**${href}`);
    await settled(page);
    return page;
  },
  "Sweden: professions and technologies narrow the list of ads, and the address remembers them": async (check) => {
    const page = await open("/sweden/vacancies", { lang: "en" });
    const total = async () => Number((await page.locator("#ads [aria-live] span").first().innerText()).replace(/\D/g, ""));
    const all = await total();
    await page.locator('main ul[aria-label="Professions"] button').first().click();
    await settled(page);
    const some = await total();
    check(all > some && some > 0, `${all} ads before the choice, ${some} after`);
    await page.locator('main ul[aria-label="Technologies in the ads"] button').first().click();
    await settled(page);
    const few = await total();
    check(few < some, `${some} ads with one filter, ${few} with two`);
    check(/role=\d+/.test(page.url()) && page.url().includes("skill="), page.url());
    await page.reload();
    await settled(page);
    check((await total()) === few, "lost after a reload");
    await page.locator("#ads button[aria-pressed=true]").first().click();
    await settled(page);
    check((await total()) > few, "a filter cannot be removed");
    const ad = await page.locator("#ads li a").first().getAttribute("href");
    check(/^https:\/\/arbetsformedlingen\.se\/platsbanken\/annonser\/\d+/.test(ad), `an ad leads to ${ad}`);
    return page;
  },
  "Sweden: the chosen place goes along, and the pay in hand follows the slider": async (check) => {
    const page = await open("/sweden/overview", { lang: "en" });
    const before = await reading(page);
    await page.locator("main [role=group] button").nth(1).click();
    await settled(page);
    check(page.url().includes("area=sweden") && (await reading(page)) !== before, "the chart did not change");
    await page.locator("aside nav a[href*='/sweden/ai']").click();
    await page.waitForURL("**/sweden/ai**");
    check(page.url().includes("area=sweden"), page.url());
    await page.goto(`${BASE}/sweden/pay`);
    await settled(page);
    const inHand = async () => Number((await reading(page)).replace(/\D/g, ""));
    const first = await inHand();
    await page.locator("main input[type=range]").focus();
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
    const later = await inHand();
    check(first > 20_000 && later > first && later - first < 5_000, `${first} kr, then ${later} kr`);
    return page;
  },
  "Benchmarks: a test, a period and a company go into the address and stay": async (check) => {
    const page = await open("/benchmarks/overview", { lang: "en" });
    check(/\d/.test(await page.locator("main section").first().innerText()) && /points behind|ahead of|error/.test(await main(page)), "nobody leads");
    await page.locator("aside nav a[href*='/benchmarks/tests']").click();
    await page.waitForURL("**/benchmarks/tests**");
    await press(page, "Areas", 1);
    check(page.url().includes("dir=agents"), page.url());
    const title = () => page.locator("main h2 a").first().innerText();
    const first = await title();
    await page.locator("main button[aria-pressed=false]").filter({ hasText: /Vending/ }).first().click();
    await settled(page);
    check((await title()) !== first && page.url().includes("test="), `still ${await title()}`);
    await page.reload();
    await settled(page);
    check(/Vending/.test(await title()), "lost after a reload");
    return page;
  },
  "Benchmarks: models can be added to the comparison and taken out": async (check) => {
    const page = await open("/benchmarks/compare", { lang: "en" });
    const chosen = () => page.locator("main thead th").allInnerTexts();
    const before = (await chosen()).length;
    const add = page.locator("main select").first();
    await add.selectOption({ index: 1 });
    await settled(page);
    const after = await chosen();
    check(after.length === before + 1 && page.url().includes("m="), `${before} columns, then ${after.length}`);
    await page.reload();
    await settled(page);
    check((await chosen()).join() === after.join(), "lost after a reload");
    await page.locator("main button[aria-label^='Remove']").first().click();
    await settled(page);
    check((await chosen()).length === before, "a model cannot be taken out");
    return page;
  },
  "Benchmarks: every kind of work has an answer with reasons, and own weights change the order": async (check) => {
    const page = await open("/benchmarks/choose", { lang: "en" });
    const work = page.locator("main ul button[aria-pressed]");
    check((await work.count()) === 8, `${await work.count()} kinds of work`);
    for (let i = 0; i < 8; i++) {
      await work.nth(i).click();
      await settled(page);
      const text = await main(page);
      check(/Why this one/.test(text) && /Limits/.test(text), `no reasons for number ${i + 1}`);
    }
    const order = () => page.locator("main ol").last().innerText();
    const before = await order();
    const sliders = page.locator("main input[type=range]");
    await sliders.last().focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    check((await order()) !== before, "the order does not follow the weights");
    return page;
  },
  "The top bar has room for every language": async (check) => {
    let page;
    for (const lang of ["en", "uk", "ru"]) {
      await page?.context().close();
      page = await open("/world-statistics/jobs", { lang });
      for (const width of [768, 900, 1024, 1279, 1280, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const gap = await page.evaluate(() => {
          const links = [...document.querySelectorAll("header nav a")].map((a) => a.getBoundingClientRect().right);
          return document.querySelector("header button[aria-busy]").parentElement.getBoundingClientRect().left - Math.max(...links);
        });
        check(gap >= 4, `${lang}, ${width} px: ${Math.round(gap)} px between the menu and the clock`);
      }
    }
    return page;
  },
};

const started = Date.now();
const projects = [...new Set((await links("/world-statistics/overview", "header nav a")).map((href) => href.split("/")[1]))];
const pages = [...new Set((await Promise.all(projects.map((project) => links(`/${project}`, "aside nav a")))).flat())];
check(pages.length === 24, "The menus", `lead to ${pages.length} pages`);

const jobs = [
  ...Object.keys(SIZES).flatMap((size, i) => pages.map((path) => () => visit(path, { size, lang: ["uk", "en", "ru"][i % 3], theme: i % 2 ? "light" : "dark" }))),
  // Without any data a page still opens, says so and offers another try.
  ...pages.filter((path) => !TEXTS.includes(path)).map((path) => async () => {
    const page = await open(path, { offline: true, lang: "en" });
    check(page.errors.length === 0, `${path} without data`, page.errors[0]);
    // A request is tried three times before the page gives up.
    await page.locator("main").getByText(/try again|retry/i).first().waitFor({ timeout: 15_000 }).catch(() => undefined);
    check(/try again|retry/i.test(await main(page)), `${path} without data`, "offers no other try");
    await page.context().close();
  }),
  ...Object.entries(flows).map(([name, flow]) => async () => {
    const page = await flow((ok, detail) => check(ok, name, detail)).catch((e) => Promise.reject(new Error(`${name}: ${e}`)));
    check(page.errors.length === 0, name, page.errors[0]);
    await page.context().close();
  }),
];
await Promise.all(Array.from({ length: WORKERS }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((e) => check(false, "Stopped", String(e).split("\n").slice(0, 3).join(" ")));
}));
await browser.close();

for (const failure of failures) console.log(`✗ ${failure}`);
console.log(`${passed} checks passed, ${failures.length} failed, ${pages.length} pages, ${Math.round((Date.now() - started) / 1000)} s`);
process.exitCode = failures.length > 0 ? 1 : 0;
