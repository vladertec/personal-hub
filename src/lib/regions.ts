import type { RegionId } from "./types";

/** Selector order. Worldwide is the default when the URL has no region. */
export const REGIONS: { id: RegionId; flag: string }[] = [
  { id: "world", flag: "🌍" },
  { id: "us", flag: "🇺🇸" },
  { id: "eu", flag: "🇪🇺" },
  { id: "cn", flag: "🇨🇳" },
  { id: "se", flag: "🇸🇪" },
  { id: "ua", flag: "🇺🇦" },
];

export const flagOf = (region: RegionId): string => REGIONS.find((r) => r.id === region)!.flag;

export const DEFAULT_REGION: RegionId = "world";

export function isRegion(v: string | null): v is RegionId {
  return REGIONS.some((r) => r.id === v);
}
