import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST, DELETE } from "@/app/api/session/route";
import { createSession, isSession } from "@/lib/session";
import { hashPassword } from "@/lib/server/password";
import { forgetAttempts, pauseOf, takeAttempt, visitorOf } from "@/lib/server/attempts";
import { config, middleware } from "@/middleware";

const HOST = "https://hub.example";
const PASSWORD = "a password for this test only";

beforeEach(async () => {
  vi.stubEnv("HUB_SESSION_SECRET", "s".repeat(43));
  vi.stubEnv("HUB_PASSWORD_HASH", await hashPassword(PASSWORD));
  vi.stubEnv("NODE_ENV", "production");
});
afterEach(() => vi.unstubAllEnvs());

const ask = (path: string, cookie?: string) => new NextRequest(HOST + path, { headers: cookie ? { cookie: `__Host-ph.session=${cookie}` } : {} });
const send = (body: unknown, { origin = HOST, ip = "203.0.113.1", method = "POST", json = true }: { origin?: string | null; ip?: string; method?: string; json?: boolean } = {}) =>
  new NextRequest(`${HOST}/api/session`, {
    method,
    headers: { host: "hub.example", "x-forwarded-for": ip, ...(origin ? { origin } : {}), ...(json ? { accept: "application/json", "content-type": "application/json" } : { "content-type": "application/x-www-form-urlencoded" }) },
    body: method === "POST" ? (json ? JSON.stringify(body) : new URLSearchParams(body as Record<string, string>).toString()) : undefined,
  });

const files = readdirSync("src/app/api", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("route.ts")).map((f) => `src/app/api/${f}`);
const pathOf = (file: string) => file.replace("src/app", "").replace("/route.ts", "").replace("[topic]", "ads");
const matcher = new RegExp(`^${config.matcher[0]}$`);

describe("door", () => {
  it("covers every route: each data route asks for the session itself, each daily job for its secret", () => {
    expect(files.length).toBeGreaterThan(12);
    for (const file of files) {
      const code = readFileSync(file, "utf8");
      if (file.includes("/session/")) continue;
      const handlers = code.match(/export (?:async )?(?:function|const) (?:GET|POST|PUT|PATCH|DELETE)\b/g) ?? [];
      const locks = code.match(file.includes("/cron/") ? /const refused = refusal\(req\);\n\s+if \(refused\) return refused;/g : /const refused = await locked\(req\);\n\s+if \(refused\) return refused;/g) ?? [];
      expect(handlers.length, file).toBeGreaterThan(0);
      expect(locks.length, file).toBe(handlers.length);
    }
  });

  it("answers 401 to an API without a session and lets it through with one", async () => {
    const token = await createSession();
    for (const path of files.map(pathOf).filter((p) => !p.includes("/cron/") && p !== "/api/session")) {
      expect(matcher.test(path), path).toBe(true);
      const refused = await middleware(ask(path));
      expect(refused.status, path).toBe(401);
      expect(refused.headers.get("cache-control")).toBe("no-store");
      expect((await middleware(ask(path, token))).headers.get("x-middleware-next"), path).toBe("1");
    }
  });

  it("sends a page to the login, and the login of somebody inside to the first page", async () => {
    const res = await middleware(ask("/world-statistics/markets?region=us"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(`${HOST}/login`);
    for (const path of ["/", "/en/sweden/overview", "/en/world-statistics/overview.rsc", "/nothing.txt", "/loginx", "/_next/image", "/_next/data/x.json", "/api"]) {
      expect(matcher.test(path), path).toBe(true);
      expect([307, 401], path).toContain((await middleware(ask(path))).status);
    }
    for (const path of ["/login", "/uk/login", "/login?next=https%3A%2F%2Fevil.example"]) {
      expect((await middleware(ask(path, await createSession()))).headers.get("location"), path).toBe(`${HOST}/world-statistics/overview`);
    }
  });

  it("sends the cookie again with an opened page, for the days that are left, and with nothing else", async () => {
    const opened = (path: string, cookie: string, dest = "document") => new NextRequest(HOST + path, { headers: { cookie: `__Host-ph.session=${cookie}`, "sec-fetch-dest": dest } });
    const token = await createSession(Date.now() - 12 * 86_400_000);
    for (const path of ["/sweden/pay", "/uk/sweden/pay"]) {
      const again = (await middleware(opened(path, token))).cookies.get("__Host-ph.session")!;
      expect(again).toMatchObject({ value: token, httpOnly: true, secure: true, sameSite: "lax", path: "/" });
      expect(Math.abs(again.maxAge! - 18 * 86_400)).toBeLessThan(5);
    }
    expect((await middleware(opened("/sweden/pay", token, "empty"))).cookies.get("__Host-ph.session")).toBeUndefined();
    expect((await middleware(opened("/api/pulse", token))).cookies.get("__Host-ph.session")).toBeUndefined();
    const over = await middleware(opened("/sweden/pay", await createSession(Date.now() - 31 * 86_400_000)));
    expect([over.status, over.cookies.get("__Host-ph.session")]).toEqual([307, undefined]);
  });

  it("leaves only the login, the program files and a few pictures open", () => {
    for (const path of ["/_next/static/chunks/a.js", "/icon.svg", "/apple-icon", "/preview.jpg", "/manifest.webmanifest", "/robots.txt", "/logos/apple.svg"]) expect(matcher.test(path), path).toBe(false);
    for (const path of ["/icon.svg.html", "/apple-iconx", "/preview", "/robots", "/_next/staticx"]) expect(matcher.test(path), path).toBe(true);
  });
});

describe("login", () => {
  it("opens with the right password and closes again", async () => {
    const res = await POST(send({ password: PASSWORD }));
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie")!;
    for (const part of ["__Host-ph.session=", "HttpOnly", "Secure", "SameSite=lax", "Path=/", "Max-Age=2592000"]) expect(cookie).toContain(part);
    expect(cookie).not.toContain("Domain");
    expect(await isSession(res.cookies.get("__Host-ph.session")!.value)).toBe(true);
    const out = await DELETE(send(null, { method: "DELETE" }));
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("gives no cookie for a wrong, empty, huge or odd password", async () => {
    let ip = 10;
    for (const body of [{ password: "wrong" }, { password: "" }, {}, { password: 5 }, { password: PASSWORD + " " }, { password: "x".repeat(5_000) }, null, [PASSWORD]]) {
      const res = await POST(send(body, { ip: `198.51.100.${ip++}` }));
      expect(res.status).toBe(401);
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("refuses other sites", async () => {
    for (const origin of [null, "null", "https://evil.example", "http://hub.example.evil"]) {
      expect((await POST(send({ password: PASSWORD }, { origin }))).status).toBe(403);
      expect((await DELETE(send(null, { method: "DELETE", origin }))).status).toBe(403);
    }
  });

  it("works as a plain form, without the script", async () => {
    const good = await POST(send({ password: PASSWORD }, { json: false, ip: "198.51.100.90" }));
    expect([good.status, good.headers.get("location")]).toEqual([303, "/"]);
    const bad = await POST(send({ password: "no" }, { json: false, ip: "198.51.100.91" }));
    expect([bad.status, bad.headers.get("location")]).toEqual([303, "/login?problem=wrong"]);
  });

  it("says so when no password is set", async () => {
    vi.stubEnv("HUB_PASSWORD_HASH", "");
    expect((await POST(send({ password: PASSWORD }))).status).toBe(503);
  });

  it("pauses after five wrong tries, also for the right password", async () => {
    const ip = "198.51.100.200";
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) seen.push((await POST(send({ password: `wrong ${i}` }, { ip }))).status);
    expect(seen).toEqual([401, 401, 401, 401, 401, 429]);
    const right = await POST(send({ password: PASSWORD }, { ip }));
    expect(right.status).toBe(429);
    expect(Number(right.headers.get("retry-after"))).toBeGreaterThan(20);
    expect((await POST(send({ password: PASSWORD }, { ip: "198.51.100.201" }))).status).toBe(200);
  });
});

describe("attempts", () => {
  it("doubles the pause up to a quarter of an hour and forgets after a quiet one", () => {
    const who = "test";
    forgetAttempts(who);
    let now = 1_000_000;
    const pauses: number[] = [];
    for (let i = 0; i < 12; i++) {
      expect(takeAttempt(who, now)).toBe(0);
      const pause = pauseOf(who, now);
      pauses.push(pause / 1000);
      expect(pause ? takeAttempt(who, now + 1) : 0).toBe(pause ? pause - 1 : 0);
      now += pause + 1;
    }
    expect(pauses).toEqual([0, 0, 0, 0, 30, 60, 120, 240, 480, 900, 900, 900]);
    expect(takeAttempt(who, now + 16 * 60_000)).toBe(0);
    expect(pauseOf(who, now + 16 * 60_000)).toBe(0);
  });

  it("counts a home as one visitor", () => {
    expect(visitorOf("203.0.113.9, 10.0.0.1")).toBe("203.0.113.9");
    expect(visitorOf("2001:db8:1:2:aaaa::1")).toBe(visitorOf("2001:db8:1:2:bbbb:cccc::2"));
    expect(visitorOf("2001:db8:1:3::1")).not.toBe(visitorOf("2001:db8:1:2::1"));
    expect(visitorOf("::1")).toBe("0:0:0:0");
    expect(visitorOf(null)).toBe("local");
  });
});
