import { describe, expect, it } from "vitest";
import { pickLang, visiblePath } from "@/lib/lang";

describe("language of a page", () => {
  it("follows the saved choice first", () => {
    expect(pickLang("ru", "uk,en;q=0.8")).toBe("ru");
    expect(pickLang("de", "uk,en;q=0.8")).toBe("uk");
  });
  it("takes the language the browser wants most", () => {
    expect(pickLang(undefined, "de-DE,ru;q=0.5,uk-UA;q=0.9")).toBe("uk");
    expect(pickLang(undefined, "sv-SE,sv;q=0.9")).toBe("en");
    expect(pickLang(undefined, null)).toBe("en");
  });
  it("is never part of the address the reader sees", () => {
    expect(visiblePath("/uk/world-statistics/economy")).toBe("/world-statistics/economy");
    expect(visiblePath("/uk")).toBe("/");
    expect(visiblePath("/ukraine")).toBe("/ukraine");
    expect(visiblePath("/world-statistics/markets")).toBe("/world-statistics/markets");
  });
});
