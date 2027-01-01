"use client";

import { useState, type ReactNode } from "react";
import { SignedBars } from "@/components/charts/ColumnChart";
import { Card, CardHeader, Notice, Segmented, Skeleton } from "@/components/ui";
import { fmtPct } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { windowChange } from "@/lib/observations";
import { sliceToPeriod } from "@/lib/periods";
import { useT } from "@/lib/settings";
import type { Frequency, IndicatorResponse, PeriodId, SeriesResult } from "@/lib/types";

/** Room for holidays at the start of a window. */
const SLACK = 20 * 86_400_000;

interface Props {
  /** Indicator whose series are ranked. */
  indicator: string;
  title: string;
  windows: PeriodId[];
  /** Opens from the "i" next to the title. */
  info?: (series: SeriesResult[]) => ReactNode;
  /** Stands below the bars. */
  links?: ReactNode;
}

/** Everything of one kind side by side: what rose and what fell over the same window. */
export function ChangeRanking({ indicator, title, windows, info, links }: Props) {
  const { t, ts, tp, lang } = useT();
  const [window, setWindow] = useState<PeriodId>("1y");
  const { data, error, retry } = useApi<IndicatorResponse>(`/api/indicator?key=${indicator}&region=world`);
  const series = (data?.series ?? []).filter((s) => s.observations.length > 0);
  const cut = series.map((s) => ({ name: ts(s.label), frequency: s.frequency, points: sliceToPeriod(s.observations, window, s.frequency) }));
  // Months and days end on different dates, so each starts its window on its own.
  const startOf = (frequency: Frequency) => Math.min(...cut.flatMap((c) => (c.frequency === frequency && c.points[0] ? [Date.parse(c.points[0][0])] : [])));
  const rows = cut.flatMap(({ name, frequency, points }) => {
    const value = windowChange(points);
    // A price that begins later would show a shorter period under the same name.
    return value === null || Date.parse(points[0][0]) - startOf(frequency) > SLACK ? [] : [{ id: name, label: name, value, text: fmtPct(value, lang) }];
  });
  return (
    <Card>
      <CardHeader title={title} info={info && series.length > 0 && info(series)} right={<Segmented size="sm" label={t("period")} value={window} onChange={setWindow} options={windows.map((id) => ({ id, label: tp(id) }))} />} />
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 p-3 sm:p-4">
        <div className="flex-[1_1_20rem] 2xl:max-w-[62rem] 3xl:max-w-none">
          {error ? <Notice tone="error">{t("error")} <button type="button" className="underline" onClick={retry}>{t("retry")}</button></Notice> : !data ? <Skeleton className="h-64 w-full" /> : <SignedBars label={`${title}, ${tp(window)}`} items={rows} />}
        </div>
        {links}
      </div>
    </Card>
  );
}
