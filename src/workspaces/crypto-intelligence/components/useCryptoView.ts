"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { usePath, useQuery } from "@/lib/query";
import { assetById, type AssetId } from "../config/assets";
import type { CryptoPeriodId } from "../domain/periods";

/** Period and coin live in the URL. A window this page does not offer falls back to its default. */
export function useCryptoView(periods: readonly CryptoPeriodId[], fallback: CryptoPeriodId) {
  const search = useQuery();
  const router = useRouter();
  const pathname = usePath();
  const period = periods.find((p) => p === search.get("period")) ?? fallback;
  const coin: AssetId = assetById((search.get("coin") ?? "btc") as AssetId).id;

  const update = useCallback(
    (patch: { period?: CryptoPeriodId; coin?: AssetId }) => {
      const next = new URLSearchParams(search.toString());
      for (const [key, value] of Object.entries(patch)) next.set(key, value);
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
    [search, router, pathname],
  );

  return { period, coin, update };
}
