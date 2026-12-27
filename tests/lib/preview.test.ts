import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { pageMeta, PREVIEW } from "@/lib/site";

const html = readFileSync("front-door/index.html", "utf8");
const config = JSON.parse(readFileSync("front-door/vercel.json", "utf8"));
const meta = (name: string) => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1];

describe("the preview of a shared link", () => {
  it("says the same at the front door and inside", () => {
    expect(html).toContain(`<title>${PREVIEW.title}</title>`);
    for (const name of ["og:title", "twitter:title"]) expect(meta(name)).toBe(PREVIEW.title);
    for (const name of ["description", "og:description", "twitter:description"]) expect(meta(name)).toBe(PREVIEW.description);
    for (const name of ["og:image", "twitter:image"]) expect(meta(name)?.endsWith(PREVIEW.image.url)).toBe(true);
    const inside = pageMeta("uk", "/sweden/pay", { title: { en: "Pay", uk: "Зарплати", ru: "Зарплаты" }, intro: { en: "", uk: "Вступ", ru: "" } });
    expect(inside).toMatchObject({ title: "Зарплати", openGraph: { title: PREVIEW.title, url: "/sweden/pay" }, twitter: { card: "summary_large_image" } });
  });
  it("has a picture of 1200 by 630 that every messenger accepts", () => {
    const picture = readFileSync(`public${PREVIEW.image.url}`);
    const frame = picture.indexOf(Buffer.from([0xff, 0xc0]));
    expect([picture.readUInt16BE(frame + 7), picture.readUInt16BE(frame + 5)]).toEqual([PREVIEW.image.width, PREVIEW.image.height]);
    expect(picture.length).toBeLessThan(300_000);
  });
});

describe("the front door", () => {
  const [rule] = config.redirects;
  const robot = new RegExp(`^${rule.missing[0].value}$`);

  it("sends people on and lets the robots of messengers read", () => {
    for (const agent of ["TelegramBot (like TwitterBot)", "Twitterbot/1.0", "facebookexternalhit/1.1", "LinkedInBot/1.0", "Slackbot-LinkExpanding 1.0", "Mozilla/5.0 (compatible; Discordbot/2.0)", "WhatsApp/2.23", "Mozilla/5.0 SkypeUriPreview"]) expect(agent).toMatch(robot);
    for (const agent of ["Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1", "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36"]) expect(agent).not.toMatch(robot);
    expect(rule).toMatchObject({ permanent: false, has: [{ key: "sec-fetch-dest", value: "document" }] });
  });
  it("leads to one address only and keeps out of search", () => {
    const hub = new URL(rule.destination).origin;
    const script = readFileSync("front-door/enter.js", "utf8");
    expect(html).toContain(`href="${hub}/"`);
    expect(script).toContain(`"${hub}" + location.pathname`);
    expect(meta("robots")).toBe("noindex, nofollow");
    expect(config.headers[0].headers[0]).toEqual({ key: "X-Robots-Tag", value: "noindex, nofollow" });
  });
  it("sends a visitor on once, and leaves a robot where it is", () => {
    const run = (userAgent: string) => {
      const replace = vi.fn();
      new Function("navigator", "location", readFileSync("front-door/enter.js", "utf8"))({ userAgent }, { pathname: "/sweden/pay", search: "?a=1", replace });
      return replace.mock.calls;
    };
    expect(run("Mozilla/5.0 (iPhone) Safari/604.1")).toEqual([["https://app.hub.sarnavskyi.com/sweden/pay?a=1"]]);
    expect(run("TelegramBot (like TwitterBot)")).toEqual([]);
  });
});
