import type { SectorId } from "../config/sectors";
import type { PulseState } from "./pulse";

export type Direction = "up" | "down" | "same";

const DIRECTION: Record<Exclude<PulseState, "unknown">, Direction> = { improving: "up", "turning-up": "up", worsening: "down", "turning-down": "down", stable: "same" };

export const directionOf = (state: PulseState): Direction | "unknown" => (state === "unknown" ? "unknown" : DIRECTION[state]);

/** Every area is in exactly one list, also when it has too little data for a direction. */
export function byDirection(sectors: { id: SectorId; state: PulseState }[]): Record<Direction | "unknown", SectorId[]> {
  const out: Record<Direction | "unknown", SectorId[]> = { up: [], down: [], same: [], unknown: [] };
  for (const s of sectors) out[directionOf(s.state)].push(s.id);
  return out;
}
