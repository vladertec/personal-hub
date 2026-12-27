import type { Area, RoleId, Skill, Trait } from "../config/ads";

/** Every answer says when it was read and whether it is an older copy. */
export type Kept<T> = T & { fetchedAt: string; stale: boolean };

export interface AdsData {
  /** Ads that are open now. */
  open: number;
  /** Last month of the two windows compared below, as YYYY-MM-01. */
  month: string;
  /** New ads in three months, and in the same three months a year earlier. */
  recent: number;
  before: number;
  roles: { id: RoleId; open: number; ai: number; recent: number; before: number }[];
  skills: { name: string; open: number }[];
  topics: { id: string; open: number }[];
  traits: Record<Trait, number>;
}
export type AdsResponse = Kept<AdsData>;

export interface Ad {
  id: string;
  title: string;
  employer: string;
  place: string;
  published: string;
  deadline: string | null;
  url: string;
}
export type LatestResponse = Kept<{ total: number; ads: Ad[] }>;

export interface PayRow {
  id: RoleId;
  /** Monthly pay before tax, in kronor, whole country. */
  p10: number | null;
  p25: number | null;
  median: number;
  p75: number | null;
  p90: number | null;
  /** Averages, the only figure published by region. */
  mean: number | null;
  meanStockholm: number | null;
  /** Average a year earlier, whole country. */
  meanBefore: number | null;
}
export type PayResponse = Kept<{ year: number; rows: PayRow[]; all: number | null }>;

export type Chance = "good" | "medium" | "small";
export type Supply = "shortage" | "balance" | "surplus" | "paradox";
export type Direction = "up" | "same" | "down";
export interface OutlookRow {
  id: RoleId;
  chance: Chance;
  supply: Supply | null;
  /** The agency's forecast for the demand. */
  ahead: Direction | null;
}
export type OutlookResponse = Kept<{ round: string; stockholm: OutlookRow[]; sweden: OutlookRow[] }>;

/** One line of the official table: pay up to `to` is taxed with `tax` kronor, or with `share` percent. */
export interface TaxLine {
  to: number;
  tax?: number;
  share?: number;
}
export type TaxResponse = Kept<{ year: number; table: number; rate: number; lines: TaxLine[] }>;

export type AiUseResponse = Kept<{ year: number; rows: { id: string; share: number }[] }>;

export interface LatestQuery {
  area: Area;
  role: RoleId | null;
  trait: Trait | null;
  skill: Skill | null;
  page: number;
}
