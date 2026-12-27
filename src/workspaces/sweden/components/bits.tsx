"use client";

import { useState, type ReactNode } from "react";
import { Segmented } from "@/components/ui";
import { fmtDate, fmtWhole } from "@/lib/format";
import { useT } from "@/lib/settings";
import type { Lang } from "@/lib/types";
import { AREAS, type Area } from "../config/ads";
import { useSwedenView } from "./useSwedenView";

export const kr = (value: number | null | undefined, lang: Lang) => (value == null ? "—" : `${fmtWhole(value, lang)} kr`);

export function AreaPicker() {
  const { t } = useT();
  const { area, update } = useSwedenView();
  return <Segmented label={t("se.area")} value={area} onChange={(next: Area) => update({ area: next })} options={AREAS.map((id) => ({ id, label: t(`se.area.${id}`) }))} />;
}

/** Who published the numbers and when they were read. */
export function Source({ name, url, at }: { name: string; url: string; at?: string }) {
  const { lang } = useT();
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
      <a href={url} target="_blank" rel="noreferrer" className="text-accent hover:underline">{name}</a>
      {at && <span>{fmtDate(at.slice(0, 10), "D", lang)}</span>}
    </p>
  );
}

export const PLATSBANKEN = { name: "Arbetsförmedlingen, Platsbanken", url: "https://arbetsformedlingen.se/platsbanken/" };

export interface Bar {
  id: string;
  label: string;
  value: number;
  text: string;
  detail?: ReactNode;
}

/** Rows a phone shows before the reader asks for the rest. */
const SHORT = 5;

/** Names on the left, bars from one common start, numbers on the right. With `onPick` a row is a filter. */
export function Bars({ items, label, max, picked, onPick }: { items: Bar[]; label: string; max?: number; picked?: string | null; onPick?: (id: string | null) => void }) {
  const { t } = useT();
  const [all, setAll] = useState(false);
  const top = max ?? Math.max(1, ...items.map((b) => b.value));
  return (
    <>
    <ul aria-label={label} className="space-y-0.5">
      {items.map((b, i) => {
        const on = picked === b.id;
        const row = (
          <>
            <span className="min-w-0 truncate" title={b.label}>{b.label}</span>
            <span aria-hidden className="h-4">
              <span className={`block h-full rounded-r bg-[var(--tone)] ${picked && !on ? "opacity-40" : ""}`} style={{ width: `max(2px, ${(b.value / top) * 100}%)` }} />
            </span>
            <span className="text-right tabular-nums"><span className="font-semibold">{b.text}</span>{b.detail && <span className="block text-[11px] leading-tight text-muted">{b.detail}</span>}</span>
          </>
        );
        const grid = "grid w-full grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-1.5 py-1 text-left text-[13px] max-sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto]";
        return (
          <li key={b.id} className={all || on || i < SHORT ? undefined : "max-sm:hidden"}>
            {onPick
              ? <button type="button" aria-pressed={on} onClick={() => onPick(on ? null : b.id)} className={`${grid} transition-colors hover:bg-panel-2 pointer-coarse:min-h-10 ${on ? "bg-panel-2" : ""}`}>{row}</button>
              : <span className={grid}>{row}</span>}
          </li>
        );
      })}
    </ul>
    {!all && items.length > SHORT && <button type="button" onClick={() => setAll(true)} className="min-h-10 px-1.5 text-[13px] text-accent sm:hidden">{t("showMore", { n: items.length - SHORT })}</button>}
    </>
  );
}
