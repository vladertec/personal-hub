"use client";

import { changeQuery, useQuery } from "@/lib/query";
import { assetById, type AssetId } from "../config/assets";
import type { CryptoPeriodId } from "../domain/periods";

/** Period and coin live in the URL. A window this page does not offer falls back to its default. */
export function useCryptoView(periods: readonly CryptoPeriodId[], fallback: CryptoPeriodId) {
  const search = useQuery();
  const period = periods.find((p) => p === search.get("period")) ?? fallback;
  const coin: AssetId = assetById((search.get("coin") ?? "btc") as AssetId).id;

  return { period, coin, update: changeQuery as (patch: { period?: CryptoPeriodId; coin?: AssetId }) => void };
}
