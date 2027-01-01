"use client";

import { NavLink } from "@/components/NavLink";
import { Sparkline } from "@/components/charts/Sparkline";
import { Gauge } from "@/components/Gauge";
import { EmojiTile } from "@/components/PageHeader";
import { toneStyle } from "@/components/tones";
import { Skeleton } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { changesInPoints, isScale } from "@/lib/observations";
import { useT } from "@/lib/settings";
import type { Lang } from "@/lib/types";
import { getSector } from "../config/sectors";
import type { SectorView, SeriesMeta } from "../domain/pulseResponse";
import { bareValue, levelText, nameOf, signed } from "../domain/text";
import { StateBadge } from "./badges";

const yearText = (change: number, meta: SeriesMeta, lang: Lang) => `${signed(change, lang)}${changesInPoints(meta.unit) ? "" : "%"}`;

/** Numbers on a card. The sector's own page has them all. */
const SHOWN = 2;

/** A sector at a glance: how it is, where it goes, and the two numbers that say most about it. */
export function SectorCard({ view, series }: { view: SectorView; series: Record<string, SeriesMeta> }) {
  const tr = useT();
  const { t, tl, ts, lang } = tr;
  const sector = getSector(view.id)!;
  return (
    <NavLink href={sector.href} style={toneStyle(sector.tone)} className="tone-card flex h-full flex-col gap-3 rounded-2xl border border-border bg-panel p-4">
      <span className="flex items-start gap-3">
        <EmojiTile emoji={sector.emoji} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug">{tl(sector.title)}</span>
          <span className="mt-1 flex flex-wrap gap-1">
            <StateBadge state={view.state} />
          </span>
        </span>
        {view.score !== null && (
          <span className="flex w-[5.25rem] shrink-0 flex-col items-center text-center">
            <Gauge score={view.score} size={76} />
            <span className="text-xs font-medium leading-tight">{levelText(sector, view.score, tr)}</span>
          </span>
        )}
      </span>
      <span className="mt-auto space-y-2">
        {view.highlights.slice(0, SHOWN).map((h) => {
          const meta = series[h.id];
          if (!meta) return null;
          return (
            <span key={h.id} className="grid grid-cols-[minmax(0,1fr)_3.5rem_auto] items-center gap-3 roomy:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] roomy:[&>svg]:h-20!">
              <span className="min-w-0">
                <span className="line-clamp-2 text-[13px] leading-snug">{nameOf(h.id, tr)}</span>
                <span className="block truncate text-[11px] text-faint">{fmtDate(h.date, meta.frequency, lang)}{!isScale(meta.unit) && ` · ${ts(meta.unit)}`}</span>
              </span>
              <Sparkline points={h.spark} height={24} />
              <span className="min-w-14 text-right">
                <span className="block text-sm font-semibold tabular-nums leading-snug">{bareValue(h.value, meta.unit, lang)}</span>
                {h.yearChange !== null && <span className="block text-[11px] tabular-nums text-faint" title={t(meta.frequency === "A" ? "vsPrevObs" : "sinceYear")}>{yearText(h.yearChange, meta, lang)}</span>}
              </span>
            </span>
          );
        })}
      </span>
    </NavLink>
  );
}

export function SectorCardsSkeleton({ count }: { count: number }) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-busy>
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} className="h-52 w-full rounded-2xl roomy:h-68" />)}
    </div>
  );
}
