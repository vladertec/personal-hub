"use client";

import { Notice, Skeleton } from "@/components/ui";
import { Glance } from "@/features/pulse/components/Glance";
import { SectorCard, SectorCardsSkeleton } from "@/features/pulse/components/SectorCard";
import { usePulse } from "@/features/pulse/components/usePulse";
import { SECTORS } from "@/features/pulse/config/sectors";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { useT } from "@/lib/settings";

/** Crypto has its own tab, so it gets a line in the short card and no card of its own. */
const SHOWN = SECTORS.filter((s) => s.id !== "crypto");

export function OverviewSection() {
  const { data, error, retry } = usePulse();
  const { t, lang } = useT();
  if (error) {
    return (
      <Notice tone="error">
        {t("error")} <button type="button" className="underline" onClick={retry}>{t("retry")}</button>
      </Notice>
    );
  }
  if (!data) {
    return (
      <>
        <Skeleton className="h-96 w-full rounded-2xl sm:h-60" />
        <SectorCardsSkeleton count={SHOWN.length} />
      </>
    );
  }
  return (
    <div className="appear space-y-3 sm:space-y-4">
      <Glance pulse={data} />
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {SHOWN.map((s) => {
          const view = data.sectors.find((v) => v.id === s.id);
          return view && <li key={s.id} className="md:max-xl:last:odd:col-span-2"><SectorCard view={view} series={data.series} /></li>;
        })}
      </ul>
      <p className="text-xs text-muted">
        {t("fetched")}: {fmtDateTime(data.builtAt, lang)}
        {data.copies && <span className="ml-2">{t("olderCopies", { n: data.copies.count, total: data.copies.total, date: fmtDate(data.copies.since.slice(0, 10), "D", lang) })}</span>}
      </p>
    </div>
  );
}
