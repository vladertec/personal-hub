"use client";

import { useCallback } from "react";
import { inkColor } from "@/components/charts/theme";
import { Notice, Segmented } from "@/components/ui";
import { useSettings, useT } from "@/lib/settings";
import { assetById, type AssetId } from "../config/assets";
import { formatNote } from "../domain/copy";
import type { CryptoPeriodId } from "../domain/periods";
import type { Note } from "../domain/types";

export function usePeriodLabel(): (id: CryptoPeriodId) => string {
  const { t, tp } = useT();
  return (id) => (id === "max" ? t("period.max") : tp(id));
}

/** Chart colour of a coin in the current theme. */
export function useAssetColor(): (id: AssetId) => string {
  const { theme } = useSettings();
  // The colours are read from the theme in use, so a new theme needs a new function.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useCallback((id: AssetId) => inkColor(assetById(id).ink), [theme]);
}

export function PeriodBar({ periods, value, onChange }: { periods: readonly CryptoPeriodId[]; value: CryptoPeriodId; onChange: (period: CryptoPeriodId) => void }) {
  const { t } = useT();
  const label = usePeriodLabel();
  return <Segmented size="sm" label={t("period")} value={value} onChange={onChange} options={periods.map((id) => ({ id, label: label(id) }))} />;
}

/** Kept with the hub, so opening a page tells nobody else about it. The name stands next to it, so the mark is decoration. */
export function AssetMark({ id, size = 28 }: { id: AssetId; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/logos/${id}.svg`} alt="" width={size} height={size} className="shrink-0 rounded-full" />;
}

export function Notes({ notes }: { notes: Note[] }) {
  const { lang } = useT();
  if (notes.length === 0) return null;
  return (
    <div className="space-y-2">
      {notes.map((note, i) => (
        <Notice key={`${note.id}-${i}`}>{formatNote(note, lang)}</Notice>
      ))}
    </div>
  );
}
