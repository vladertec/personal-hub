import type { RegionId } from "@/lib/types";
import type { IndicatorDef } from "./indicators";
import { PLAIN } from "./plain";

/**
 * The region a statistic opens with: the reader's choice where it exists, otherwise the
 * indicator's own start. The page always writes which one is on screen.
 */
export function regionFor(def: IndicatorDef, chosen: RegionId | null): RegionId {
  if (chosen && def.regions[chosen]) return chosen;
  if (!chosen && def.start) return def.start;
  return def.regions.world ? "world" : PLAIN[def.key].home;
}
