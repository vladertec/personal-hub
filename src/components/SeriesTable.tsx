"use client";

import { columnFormat, fmtDate } from "@/lib/format";
import { useT } from "@/lib/settings";
import type { Frequency, Observation } from "@/lib/types";

const MAX_ROWS = 250;
const FINEST_FIRST: Frequency[] = ["D", "W", "M", "Q", "A"];

export interface TableSeries {
  name: string;
  unit: string;
  frequency: Frequency;
  points: Observation[];
}

/** The numbers behind a chart, newest first. */
export function SeriesTable({ series }: { series: TableSeries[] }) {
  const { t, lang } = useT();
  const maps = series.map((s) => new Map(s.points));
  const dates = [...new Set(series.flatMap((s) => s.points.map(([d]) => d)))].sort().reverse();
  const shown = dates.slice(0, MAX_ROWS);
  const formats = maps.map((m) => columnFormat(shown.flatMap((d) => m.get(d) ?? []), lang));
  // A monthly and a daily series share the date column, so the finer one decides how dates are written.
  const freq = FINEST_FIRST.find((f) => series.some((s) => s.frequency === f)) ?? "D";

  return (
    <div>
      <div className="max-h-[56vh] overflow-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-right text-xs tabular-nums">
          <thead className="sticky top-0 bg-panel-2 text-muted">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-medium">{t("date")}</th>
              {series.map((s) => (
                <th scope="col" key={s.name} className="px-3 py-2 font-medium">
                  {s.name}
                  <span className="block font-normal text-faint">{s.unit}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((d) => (
              <tr key={d} className="border-t border-border/60">
                <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-left font-normal text-muted">{fmtDate(d, freq, lang)}</th>
                {maps.map((m, i) => {
                  const v = m.get(d);
                  return <td key={i} className="whitespace-nowrap px-3 py-1.5">{v === undefined ? "" : formats[i](v)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dates.length > MAX_ROWS && <p className="mt-2 text-xs text-muted">{t("rowsShown", { shown: MAX_ROWS, total: dates.length })}</p>}
    </div>
  );
}
