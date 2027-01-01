"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardHeader, Change } from "@/components/ui";
import { fmtDate, fmtNumber } from "@/lib/format";
import { useT } from "@/lib/settings";
import { companyVar } from "../config/companies";
import { predecessor } from "../domain/catalog";
import type { Board } from "../domain/types";
import { fmtPrices, ModelName, Sources } from "./bits";

const SEEN = "ph.benchmarks.seen";

/** Day of the visit before this one. A second look on the same day still counts as the same visit. */
function useLastVisit(): string | null {
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    try {
      const saved = JSON.parse(localStorage.getItem(SEEN) ?? "null") as { today: string; before: string | null } | null;
      const before = saved ? (saved.today === today ? saved.before : saved.today) : null;
      localStorage.setItem(SEEN, JSON.stringify({ today, before }));
      setLast(before);
    } catch {
      // Without storage nothing is marked as new.
    }
  }, []);
  return last;
}

/** The last releases against the models they replaced. */
export function News({ board }: { board: Board }) {
  const { t, lang } = useT();
  const last = useLastVisit();
  const releases = useMemo(() => board.models.slice(0, 8).map((m) => ({ m, before: predecessor(m, board.models) })), [board]);
  const fresh = (date: string) => last != null && date > last;

  return (
    <Card className="appear">
      <CardHeader title={t("bm.releases")} info={t("bm.releasesInfo")} />
      <ul className="grid gap-x-8 p-3 sm:px-4 lg:grid-cols-2">
        {releases.map(({ m, before }) => {
          const gain = m.index && before?.index ? m.index.value - before.index.value : null;
          return (
            <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-t border-border/60 py-2 text-[13px]">
              <span className="flex min-w-0 items-center gap-2 font-medium">
                <ModelName model={m} />
                {fresh(m.released) && <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: `color-mix(in srgb, ${companyVar(m.company)} 18%, transparent)` }}>{t("bm.new")}</span>}
              </span>
              <span className="text-right tabular-nums">{gain != null ? <Change value={gain}>{`${gain >= 0 ? "+" : "−"}${fmtNumber(Math.abs(gain), 1, lang)}`}</Change> : <span className="text-faint">N/A</span>}</span>
              <span className="truncate pl-4 text-xs text-muted">{fmtDate(m.released, "D", lang)}{before && ` · ${t("bm.against", { model: before.name })}`}</span>
              <span className="text-right text-xs tabular-nums text-muted">{fmtPrices(m.price, lang)}</span>
            </li>
          );
        })}
      </ul>
      <Sources board={board} ids={["epoch", "models-dev"]} className="px-3 pb-3 sm:px-4" />
    </Card>
  );
}
