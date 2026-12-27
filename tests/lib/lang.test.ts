import { describe, expect, it } from "vitest";
import { pickLang, visiblePath } from "@/lib/lang";

describe("language of a page", () => {
  it("is the saved choice", () => {
    expect(pickLang("ru")).toBe("ru");
    expect(pickLang("uk")).toBe("uk");
  });
  it("is English for everybody without one", () => {
    expect(pickLang(undefined)).toBe("en");
    expect(pickLang("de")).toBe("en");
  });
  it("is never part of the address the reader sees", () => {
    expect(visiblePath("/uk/world-statistics/economy")).toBe("/world-statistics/economy");
    expect(visiblePath("/uk")).toBe("/");
    expect(visiblePath("/ukraine")).toBe("/ukraine");
    expect(visiblePath("/world-statistics/markets")).toBe("/world-statistics/markets");
  });
});
