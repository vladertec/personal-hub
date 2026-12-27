import { describe, expect, it } from "vitest";
import { allSeries } from "@/lib/data/registry";
import en from "@/shared/i18n/en.json";
import ru from "@/shared/i18n/ru.json";
import seriesRu from "@/shared/i18n/series.ru.json";
import seriesUk from "@/shared/i18n/series.uk.json";
import uk from "@/shared/i18n/uk.json";
import { LUXURY_SHARES } from "@/workspaces/world-statistics/config/luxury";

type Tree = { [key: string]: string | Tree };

const flat = (tree: Tree, prefix = ""): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [[prefix + key, value] as [string, string]] : flat(value, `${prefix}${key}.`)));
const slots = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const base = new Map(flat(en as Tree));

describe.each([["uk", uk], ["ru", ru]])("%s dictionary", (_, dict) => {
  const other = new Map(flat(dict as Tree));
  it("has the keys of the English one", () => {
    expect([...other.keys()].sort()).toEqual([...base.keys()].sort());
  });
  it("keeps every variable", () => {
    for (const [key, text] of base) expect(slots(other.get(key)!), key).toEqual(slots(text));
  });
});

/** Names of companies and codes of currencies are written the same way in every language. */
const NAMES = new Set(["STOXX Europe 600", ...LUXURY_SHARES.flatMap((x) => [x.name, x.currency]), "Louis Vuitton", "Chanel", "Gucci", "Dior"]);

describe("series dictionary", () => {
  it("translates every label, unit, place and note the catalogue can show", () => {
    const known = new Set([...Object.keys(seriesUk), ...NAMES]);
    const missing = new Set<string>();
    for (const { spec } of allSeries()) {
      for (const text of [spec.label, spec.unit, spec.geography, spec.note]) if (text && !known.has(text)) missing.add(text);
    }
    expect([...missing]).toEqual([]);
  });
  it("has both languages for every entry", () => {
    expect(Object.keys(seriesRu)).toEqual(Object.keys(seriesUk));
    for (const [key, text] of [...Object.entries(seriesUk), ...Object.entries(seriesRu)]) expect(text.trim(), key).not.toBe("");
  });
});
