#!/usr/bin/env node
/**
 * Walks through the login in the installed Chrome. Starts a copy of the built hub with a password
 * of its own, so it needs no real one and leaves the running hub alone.
 *   npm run build, then npm run e2e:door
 */
import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { hash } from "@node-rs/argon2";
import { chromium } from "playwright-core";

const PORT = 3199;
const BASE = `http://localhost:${PORT}`;
const PASSWORD = `${randomBytes(12).toString("base64url")} ї#`;
const env = {
  ...process.env,
  HUB_PASSWORD_HASH: Buffer.from(await hash(PASSWORD, { algorithm: 2, memoryCost: 65_536, timeCost: 3, parallelism: 1 })).toString("base64url"),
  HUB_SESSION_SECRET: randomBytes(32).toString("base64url"),
  CRON_SECRET: randomBytes(32).toString("base64url"),
};
const DAY = 86_400_000;

/** A cookie as the server would have signed it at that moment. */
function cookieFrom(issuedAt) {
  const part = `${issuedAt.toString(36)}.${randomBytes(16).toString("base64url")}`;
  return { name: "ph.session", value: `${part}.${createHmac("sha256", `${env.HUB_SESSION_SECRET}\n${env.HUB_PASSWORD_HASH}`).update(`personal-hub session v1 ${part}`).digest("base64url")}`, url: BASE };
}

const failures = [];
let passed = 0;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env, stdio: "ignore" });
const browser = await chromium.launch({ channel: "chrome", headless: true });
for (let i = 0; i < 60 && !(await fetch(`${BASE}/login`).catch(() => null)); i++) await new Promise((r) => setTimeout(r, 250));

/** Each visitor has an address, because wrong passwords are counted by address. */
let visitors = 0;
async function visitor({ cookie, size = [1280, 800], lang = "en" } = {}) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: size[0] < 1024, isMobile: size[0] < 1024, reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": `192.0.2.${++visitors}` } });
  await context.addCookies([{ name: "ph.lang", value: lang, url: BASE }, ...(cookie ? [cookie] : [])]);
  return context;
}
async function tab(context, path) {
  const page = await context.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && !/status of (401|403|429)/.test(m.text()) && page.errors.push(m.text()));
  await page.goto(BASE + path);
  return page;
}
const type = async (page, password) => {
  await page.locator("#password").fill(password);
  await page.keyboard.press("Enter");
};
const message = (page) => page.locator("#door-message:not(:empty)").innerText({ timeout: 10_000 });
const inside = (page) => page.locator("main#content h1").first().waitFor({ timeout: 20_000 });
const atDoor = (page) => page.locator("#password").waitFor({ timeout: 10_000 });

const routes = readdirSync("src/app/api", { recursive: true }).map(String).filter((f) => f.endsWith("route.ts") && !/cron|session/.test(f)).map((f) => `/api/${f.replace("/route.ts", "").replace("[topic]", "pay")}`);

const flows = {
  "Without a session no page and no data gets out": async (check) => {
    for (const path of ["/", "/world-statistics/overview", "/uk/sweden/pay", "/benchmarks/tests?dir=agents", "/en", "/nothing-here"]) {
      const res = await fetch(BASE + path, { redirect: "manual" });
      check([307, 308].includes(res.status), `${path} answers ${res.status}`);
      const end = await fetch(BASE + path);
      check(new URL(end.url).pathname === "/login" && !/GDP|Bitcoin/.test(await end.text()), `${path} ends at ${end.url}`);
      const rsc = await fetch(BASE + path, { headers: { RSC: "1", "Next-Router-Prefetch": "1" }, redirect: "manual" });
      check(rsc.status >= 300 && rsc.status < 400, `${path} gives ${rsc.status} to the router`);
    }
    for (const path of routes) for (const method of ["GET", "POST", "HEAD", "OPTIONS"]) {
      const res = await fetch(BASE + path, { method });
      check(res.status === 401 && /no-store/.test(res.headers.get("cache-control")), `${method} ${path} answers ${res.status}`);
    }
    for (const path of ["benchmarks", "listings", "series"]) check((await fetch(`${BASE}/api/cron/${path}`)).status === 401, `the daily job ${path} is open`);
  },
  "A wrong password is refused, the right one leads to the page that was asked for": async (check) => {
    const context = await visitor();
    const page = await tab(context, "/sweden/pay");
    check(page.url() === `${BASE}/login?next=%2Fsweden%2Fpay`, page.url());
    await type(page, "not the password");
    check(/Wrong password/.test(await message(page)), await message(page));
    check((await context.cookies()).every((c) => c.name !== "ph.session"), "a wrong password sets a cookie");
    await type(page, PASSWORD);
    await inside(page);
    check(new URL(page.url()).pathname === "/sweden/pay", page.url());
    const cookie = (await context.cookies()).find((c) => c.name === "ph.session");
    const days = (cookie.expires * 1000 - Date.now()) / DAY;
    check(cookie.httpOnly && cookie.sameSite === "Lax" && days > 29.9 && days <= 30, JSON.stringify({ ...cookie, value: "" }));
    const kept = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie);
    check(!kept.includes(PASSWORD) && !kept.includes("ph.session"), "the password or the session can be read by a script");
    await page.reload();
    await inside(page);
    await page.goto(`${BASE}/login`);
    await inside(page);
    check(page.errors.length === 0, page.errors[0]);
    return context;
  },
  "Leaving closes every tab, empties the store and the Back button shows nothing": async (check) => {
    const context = await visitor({ cookie: cookieFrom(Date.now()) });
    const first = await tab(context, "/sweden/guide");
    await first.goto(`${BASE}/crypto-intelligence/overview`);
    const second = await tab(context, "/world-statistics/overview");
    await Promise.all([inside(first), inside(second)]);
    await first.waitForTimeout(1500);
    await first.locator("aside").getByRole("button", { name: "Log out" }).click();
    await Promise.all([atDoor(first), atDoor(second)]);
    check((await context.cookies()).every((c) => c.name !== "ph.session"), "the cookie stays");
    await first.waitForTimeout(1000);
    const rows = await first.evaluate(async () => {
      const names = (await indexedDB.databases()).map((d) => d.name);
      let n = 0;
      for (const name of names) {
        const db = await new Promise((ok, no) => Object.assign(indexedDB.open(name), { onsuccess: (e) => ok(e.target.result), onerror: no }));
        for (const store of db.objectStoreNames) n += await new Promise((ok) => (db.transaction(store).objectStore(store).count().onsuccess = (e) => ok(e.target.result)));
        db.close();
      }
      return n;
    });
    check(rows === 0, `${rows} answers stay on the device`);
    await first.goBack();
    await atDoor(first);
    return context;
  },
  "On a phone the menu has the way out": async (check) => {
    const context = await visitor({ cookie: cookieFrom(Date.now()), size: [390, 664], lang: "uk" });
    const page = await tab(context, "/sweden/guide");
    await inside(page);
    await page.locator("header button").first().click();
    await page.locator("dialog").getByRole("button", { name: "Вийти" }).click();
    await atDoor(page);
    check((await page.locator("html").getAttribute("lang")) === "uk", "the login forgot the language");
    return context;
  },
  "A session ends after 30 days, and an open page then asks for the password again": async (check) => {
    const old = await visitor({ cookie: cookieFrom(Date.now() - 30 * DAY - 60_000) });
    const page = await tab(old, "/world-statistics/jobs");
    await atDoor(page);
    await old.close();
    for (const bad of [cookieFrom(Date.now() + DAY), { ...cookieFrom(Date.now()), value: `${cookieFrom(Date.now()).value.slice(0, -4)}AAAA` }, { ...cookieFrom(Date.now()), value: "1.2.3" }]) {
      const context = await visitor({ cookie: bad });
      await atDoor(await tab(context, "/world-statistics/jobs"));
      await context.close();
    }
    const context = await visitor({ cookie: cookieFrom(Date.now() - 29.9 * DAY) });
    const open = await tab(context, "/world-statistics/jobs?region=us");
    await inside(open);
    await open.waitForTimeout(1000);
    await context.clearCookies({ name: "ph.session" });
    await open.locator("header button[aria-busy]").click();
    await atDoor(open);
    check(new URL(open.url()).searchParams.get("next") === "/world-statistics/jobs?region=us", open.url());
    await type(open, PASSWORD);
    await inside(open);
    check(open.url().endsWith("/world-statistics/jobs?region=us"), open.url());
    check(open.errors.length === 0, open.errors[0]);
    return context;
  },
  "The login leads nowhere but into the hub": async (check) => {
    for (const next of ["https://example.com", "//example.com", "/\\example.com", "/%5Cexample.com", "javascript:alert(1)", "/login", "/api/pulse"]) {
      const context = await visitor();
      const page = await tab(context, `/login?next=${encodeURIComponent(next)}`);
      await type(page, PASSWORD);
      await inside(page).catch(() => null);
      check(page.url().startsWith(`${BASE}/`) && !/login|api/.test(new URL(page.url()).pathname), `${next} leads to ${page.url()}`);
      await context.close();
    }
  },
  "Another site can neither log in nor log out": async (check) => {
    for (const method of ["POST", "DELETE"]) {
      const res = await fetch(`${BASE}/api/session`, { method, headers: { Origin: "https://example.com", "Content-Type": "application/json", Accept: "application/json" }, body: method === "POST" ? JSON.stringify({ password: PASSWORD }) : undefined });
      check(res.status === 403 && !res.headers.get("set-cookie"), `${method} answers ${res.status}`);
    }
  },
  "After five wrong passwords there is a pause, which grows": async (check) => {
    const context = await visitor();
    const page = await tab(context, "/login");
    for (let i = 0; i < 5; i++) {
      await type(page, `wrong ${i}`);
      await page.waitForResponse("**/api/session");
      await page.locator("#door-message:not(:empty)").waitFor();
    }
    check(/Too many/.test(await message(page)) && (await page.locator("button[type=submit]").isDisabled()), await message(page));
    const res = await page.evaluate(async (password) => {
      const r = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ password }) });
      return { status: r.status, after: Number(r.headers.get("retry-after")) };
    }, PASSWORD);
    check(res.status === 429 && res.after > 20 && res.after <= 30, JSON.stringify(res));
    return context;
  },
  "The login fits every screen and speaks three languages": async (check) => {
    for (const [lang, word] of [["en", "Password"], ["uk", "Пароль"], ["ru", "Пароль"]]) for (const size of [[320, 568], [390, 664], [844, 390], [768, 1024], [1440, 900], [3840, 2160]]) {
      const context = await visitor({ size, lang });
      const page = await tab(context, "/login");
      await atDoor(page);
      const seen = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, button: document.querySelector("button[type=submit]").getBoundingClientRect().bottom, high: innerHeight, robots: document.querySelector('meta[name="robots"]')?.content }));
      check(seen.over <= 0 && seen.button <= Math.max(seen.high, 568) && /noindex/.test(seen.robots), `${lang} ${size}: ${JSON.stringify(seen)}`);
      check((await page.locator("label[for=password]").innerText()) === word, `${lang}: ${await page.locator("label[for=password]").innerText()}`);
      check(page.errors.length === 0, page.errors[0]);
      await context.close();
    }
  },
};

const started = Date.now();
const jobs = Object.entries(flows);
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [name, flow] = job;
    try {
      await (await flow((ok, detail = "") => (ok ? passed++ : failures.push(`${name}: ${detail}`))))?.close();
    } catch (e) {
      failures.push(`${name}: stopped, ${String(e).split("\n").slice(0, 2).join(" ")}`);
    }
  }
}));
await browser.close();
server.kill();
for (const failure of failures) console.log(`✗ ${failure}`);
console.log(`${passed} checks passed, ${failures.length} failed, ${Math.round((Date.now() - started) / 1000)} s`);
process.exitCode = failures.length > 0 ? 1 : 0;
