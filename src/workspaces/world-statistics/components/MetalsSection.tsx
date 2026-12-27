"use client";

import { fmtDate } from "@/lib/format";
import { useT } from "@/lib/settings";
import type { PeriodId, SeriesResult } from "@/lib/types";
import { ChangeRanking } from "./ChangeRanking";

const WINDOWS: PeriodId[] = ["1y", "5y", "10y"];

/** Below the main chart: every metal over the same window. */
export function MetalsSection() {
  const { t } = useT();
  return <ChangeRanking indicator="metals" title={t("metals.all")} windows={WINDOWS} aside={(series) => <Dates series={series} />} />;
}

/** Some prices are of the last trading day and others the average of a month, which the bars alone do not tell. */
function Dates({ series }: { series: SeriesResult[] }) {
  const { t, ts, lang } = useT();
  const line = (frequency: "D" | "M") => {
    const list = series.filter((s) => s.frequency === frequency);
    if (list.length === 0) return null;
    const names = list.map((s) => ts(s.label)).join(", ");
    return <p>{t(frequency === "D" ? "metals.daily" : "metals.monthly", { date: fmtDate(list[0].observations.at(-1)![0], frequency, lang) })}: {names}</p>;
  };
  return <div className="max-w-md flex-[1_1_16rem] space-y-1 text-xs text-muted">{line("D")}{line("M")}</div>;
}
