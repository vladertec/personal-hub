"use client";

import type { CSSProperties } from "react";
import { inkOf, inkVar } from "@/components/charts/inks";
import { Change, Skeleton } from "@/components/ui";
import { fmtPct, fmtReading } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { windowChange } from "@/lib/observations";
import { sliceToPeriod } from "@/lib/periods";
import { useT } from "@/lib/settings";
import type { IndicatorResponse } from "@/lib/types";
import { getIndicator } from "../config/indicators";
import { METAL_GROUPS, METAL_KEYS } from "../config/indicators.metals";

/** Letters this small need more contrast than the line of the metal has. */
const SIGN = { color: "color-mix(in srgb, var(--tone) 45%, var(--text))" };

/** Every metal with its price and the change over a year. A tile opens the metal in the main chart. */
export function MetalTiles({ active, onSelect }: { active: string; onSelect: (key: string) => void }) {
  const { t, tl, ts, lang } = useT();
  const { data } = useApi<IndicatorResponse>("/api/indicator?key=metals&region=world");

  const tile = (key: string, sign: string) => {
    const s = data?.series[METAL_KEYS.indexOf(key)];
    const last = s?.observations.at(-1);
    const change = s ? windowChange(sliceToPeriod(s.observations, "1y", s.frequency)) : null;
    return (
      <li key={key} className="min-w-0 grow basis-[calc(50%-0.25rem)] sm:max-xl:basis-[22%]">
        <button
          type="button"
          onClick={() => onSelect(key)}
          aria-pressed={key === active}
          style={{ "--tone": inkVar(inkOf(getIndicator(key)!.regions.world![0].label)!) } as CSSProperties}
          className={`flex h-full w-full flex-col justify-between gap-1 rounded-xl border px-2.5 py-2 text-left transition-colors duration-150 ${
            key === active ? "border-[var(--tone)] bg-[color-mix(in_srgb,var(--tone)_9%,var(--panel))]" : "border-border bg-panel hover:border-[color-mix(in_srgb,var(--tone)_50%,var(--border))]"
          }`}
        >
          <span className="flex w-full items-center gap-1.5 text-[13px] font-medium">
            <span aria-hidden style={SIGN} className="tile grid h-5 w-6 shrink-0 place-items-center rounded text-[11px] font-semibold">{sign}</span>
            <span className="truncate">{tl(getIndicator(key)!.title)}</span>
          </span>
          {s && last ? (
            <span className="flex w-full items-baseline justify-between gap-1.5">
              <span className="font-semibold tabular-nums">{fmtReading(last[1], s.observations, lang)}</span>
              {change !== null && <span className="text-xs" title={t("sinceYear")}><Change value={change}>{fmtPct(change, lang)}</Change></span>}
            </span>
          ) : data ? (
            <span className="text-xs text-down">{t("error")}</span>
          ) : (
            <Skeleton className="h-6 w-full" />
          )}
        </button>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {METAL_GROUPS.map((group) => (
        // Beside the chart the tiles share its height, so a group takes as much of it as it has rows.
        <section key={group.id} className="flex flex-col" style={{ flexGrow: Math.ceil(group.metals.length / 2) }}>
          <h3 className="mb-1.5 text-xs text-muted"><span className="font-medium text-text">{t(`metals.${group.id}`)}</span>, {ts(group.unit)}</h3>
          <ul className="flex grow flex-wrap gap-2">{group.metals.map(([key, sign]) => tile(key, sign))}</ul>
        </section>
      ))}
    </div>
  );
}
