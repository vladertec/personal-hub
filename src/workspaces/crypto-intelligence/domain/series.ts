import type { Observation } from "@/lib/types";

export function stamp(iso: string): number {
  return Date.parse(iso.includes("T") ? iso : `${iso}T00:00:00Z`);
}

export function inWindow(points: Observation[], start: string): Observation[] {
  return points.filter(([t]) => t >= start);
}
