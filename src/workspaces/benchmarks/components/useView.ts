"use client";

import { useMemo } from "react";
import { changeQuery, useQuery } from "@/lib/query";
import { COMPANY_IDS, isCompany, type CompanyId } from "../config/companies";
import { predecessor } from "../domain/catalog";
import type { Model } from "../domain/types";

export const GENERATIONS = ["current", "previous", "all"] as const;
export type Generation = (typeof GENERATIONS)[number];
export const SPANS = { "6m": 183, "1y": 366, "2y": 731, max: Infinity } as const;
export type Span = keyof typeof SPANS;

/** The filters live in the address, so a view can be saved as a bookmark. */
export function useView() {
  const search = useQuery();

  return useMemo(() => {
    const picked = (search.get("by") ?? "").split(",").filter(isCompany);
    const generation = search.get("gen");
    const span = search.get("since");
    return {
      get: (key: string) => search.get(key),
      companies: picked.length ? picked : [...COMPANY_IDS],
      generation: GENERATIONS.find((g) => g === generation) ?? null,
      span: span && span in SPANS ? (span as Span) : null,
      update: changeQuery,
    };
  }, [search]);
}

/** Switches one company. All three on is the plain address, and the last one stays on. */
export function toggled(list: CompanyId[], id: CompanyId): string | null {
  const next = list.includes(id) ? list.filter((c) => c !== id) : [...list, id];
  if (!next.length || next.length === COMPANY_IDS.length) return null;
  return COMPANY_IDS.filter((c) => next.includes(c)).join(",");
}

/** Current models, the ones they replaced as well, or everything on record. */
export function generationFilter(models: Model[], generation: Generation): (m: Model) => boolean {
  if (generation === "all") return () => true;
  if (generation === "current") return (m) => m.current;
  const ids = new Set<string>();
  for (const m of models.filter((x) => x.current)) {
    ids.add(m.id);
    const before = predecessor(m, models);
    if (before) ids.add(before.id);
  }
  return (m) => ids.has(m.id);
}
