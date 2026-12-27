import { describe, expect, it } from "vitest";
import type { L10n } from "@/lib/types";
import { AI_GROUPS, AI_TOPICS, ROLES } from "@/workspaces/sweden/config/ads";
import { CHECKED, GUIDE } from "@/workspaces/sweden/config/guide";

const texts = GUIDE.flatMap((card): L10n[] => [card.title, ...card.points, ...(card.steps ? [card.steps.caption, ...card.steps.columns.map((c) => c.tick)] : [])]);
/** The figures of a text without their spaces, commas and units. */
const figures = (text: string) => [...text.replace(/(\d)[\s,\u00a0](?=\d{3})/g, "$1").matchAll(/\d+/g)].map((m) => Number(m[0])).sort((a, b) => a - b);

describe("the Sweden guide", () => {
  it("is written in three languages with the same figures", () => {
    for (const text of [...texts, ...ROLES.map((r) => r.title), ...AI_TOPICS.map((x) => x.title), ...AI_GROUPS.map((g) => g.title)]) {
      for (const lang of ["uk", "ru"] as const) {
        expect(text[lang].trim(), text.en).not.toBe("");
        expect(figures(text[lang]), text.en).toEqual(figures(text.en));
      }
    }
  });
  it("names an official page for every rule and the day it was read", () => {
    expect(CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const card of GUIDE) {
      expect(card.links.length, card.title.en).toBeGreaterThan(0);
      for (const link of card.links) expect(link.url).toMatch(/^https:\/\//);
    }
  });
});
