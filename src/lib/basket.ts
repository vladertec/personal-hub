import type { MarketItem } from "./types";

/**
 * What a group of companies gained together: its value now against its value when
 * the window opened. Weighing the returns by today's size instead would count the
 * winners twice, once for growing and once for being large because they grew.
 */
export function groupReturn(items: MarketItem[]): number | null {
  const members = items.filter((i) => !i.partial && i.changePct !== null && i.changePct > -100);
  if (members.length === 0) return null;
  // Without market values every company counts the same.
  if (members.some((i) => !i.marketCapUsd)) return members.reduce((sum, i) => sum + i.changePct!, 0) / members.length;
  const now = members.reduce((sum, i) => sum + i.marketCapUsd!, 0);
  const before = members.reduce((sum, i) => sum + i.marketCapUsd! / (1 + i.changePct! / 100), 0);
  return (now / before - 1) * 100;
}
