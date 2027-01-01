"use client";

import { useState } from "react";
import { fmtNumber } from "@/lib/format";
import { useT } from "@/lib/settings";
import type { Unit } from "../config/benchmarks";
import { companyVar } from "../config/companies";
import type { Effort, Model } from "../domain/types";
import { ModelName, Setting } from "./bits";

export interface Row {
  id: string;
  model: Model;
  value: number;
  low?: number;
  high?: number;
  effort?: Effort;
  harness?: string;
  text: string;
  /** Distance to the first, or a word that says there is none. */
  gap?: string;
  title?: string;
}

/** Bars from one common start. Ratings have no zero, so they become dots on a scale that fits them. */
export function Ranking({ rows, unit, label, limit = 12 }: { rows: Row[]; unit: Unit | "speed"; label: string; limit?: number }) {
  const { t, lang } = useT();
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, limit);
  const ends = rows.flatMap((r) => [r.value, r.low ?? r.value, r.high ?? r.value]);
  const [least, most] = [Math.min(...ends), Math.max(...ends)];
  const dots = unit === "elo" || least < 0;
  const room = (most - least) * 0.06 || 1;
  // One result with a huge error would squeeze all the others into a corner.
  const top = Math.min(most, Math.max(...rows.map((r) => r.value)) * 1.35);
  const [from, to] = dots ? [least - room, most + room] : [0, top];
  const at = (v: number) => Math.min(100, Math.max(0, (100 * (v - from)) / (to - from)));

  return (
    <div className="@container">
      <ol aria-label={label} data-chart>
        {shown.map((r, i) => (
          <li key={r.id} title={r.title} className="grid grid-cols-[1.25rem_minmax(0,9.5rem)_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg py-1 text-[13px] transition-colors hover:bg-panel-2/60 @xl:grid-cols-[1.5rem_minmax(0,13rem)_minmax(0,1fr)_auto] @xl:gap-x-3 @6xl:grid-cols-[1.5rem_minmax(0,20rem)_minmax(0,1fr)_auto]">
            <span className="text-right text-xs tabular-nums text-muted">{i + 1}</span>
            <span className="min-w-0">
              <ModelName model={r.model} className="font-medium leading-tight" />
              <Setting effort={r.effort} harness={r.harness} className="pl-4" />
            </span>
            <span aria-hidden className="relative h-5">
              {dots ? (
                <>
                  <span className="absolute inset-x-0 top-1/2 h-px bg-border/70" />
                  <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-300" style={{ left: `${at(r.value)}%`, background: companyVar(r.model.company) }} />
                </>
              ) : (
                <span className="absolute inset-y-0.5 left-0 rounded-r transition-[width] duration-300" style={{ width: `max(2px, ${at(r.value)}%)`, background: companyVar(r.model.company) }} />
              )}
              {r.low != null && r.high != null && r.high > r.low && (
                <span className="absolute top-1/2 h-2 -translate-y-1/2 border-x border-text/60" style={{ left: `${at(r.low)}%`, width: `${at(r.high) - at(r.low)}%` }}><span className="absolute inset-x-0 top-1/2 h-px bg-text/60" /></span>
              )}
            </span>
            <span className="min-w-12 text-right tabular-nums leading-tight"><span className="font-semibold">{r.text}</span>{r.gap && <span className="block text-[11px] text-muted">{r.gap}</span>}</span>
          </li>
        ))}
      </ol>
      {!all && rows.length > limit && <button type="button" onClick={() => setAll(true)} className="mt-1 min-h-9 px-1.5 text-[13px] text-accent hover:underline">{t("showMore", { n: fmtNumber(rows.length - limit, 0, lang) })}</button>}
    </div>
  );
}
