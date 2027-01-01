"use client";

import { changeQuery, useQuery } from "@/lib/query";
import { isArea, isSkill, isTrait, roleById, type Area, type RoleId, type Skill, type Trait } from "../config/ads";

interface View {
  area: Area;
  role: RoleId | null;
  trait: Trait | null;
  skill: Skill | null;
}

/** Area and filters live in the address, so a list of ads can be bookmarked. */
export function useSwedenView(): View & { update: (patch: Partial<View>) => void } {
  const search = useQuery();
  const area = search.get("area");
  const trait = search.get("trait");
  const skill = search.get("skill");

  return {
    area: isArea(area) ? area : "stockholm",
    role: roleById(search.get("role"))?.ssyk ?? null,
    trait: isTrait(trait) ? trait : null,
    skill: isSkill(skill) ? skill : null,
    update: changeQuery,
  };
}
