"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { usePath, useQuery } from "@/lib/query";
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
  const router = useRouter();
  const pathname = usePath();
  const area = search.get("area");
  const trait = search.get("trait");
  const skill = search.get("skill");

  const update = useCallback(
    (patch: Partial<View>) => {
      const next = new URLSearchParams(search.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
    [search, router, pathname],
  );

  return {
    area: isArea(area) ? area : "stockholm",
    role: roleById(search.get("role"))?.ssyk ?? null,
    trait: isTrait(trait) ? trait : null,
    skill: isSkill(skill) ? skill : null,
    update,
  };
}
