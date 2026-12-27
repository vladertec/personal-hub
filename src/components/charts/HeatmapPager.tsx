"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/lib/settings";

/** About as many tiles as a 620px treemap can label. Every heatmap starts here. */
export const HEATMAP_PAGE = 60;

/**
 * How many ranked companies a heatmap shows. Grows only on "Load more".
 * A new `resetKey` (region, filter, search) starts again from the first page,
 * computed during render so the old, longer list never flashes.
 */
export function useHeatmapLimit(resetKey: string) {
  const [state, setState] = useState({ key: resetKey, limit: HEATMAP_PAGE });
  const limit = state.key === resetKey ? state.limit : HEATMAP_PAGE;
  const more = () => setState({ key: resetKey, limit: limit + HEATMAP_PAGE });
  return { limit, more };
}

export function HeatmapPager({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  const { t, lang } = useT();
  if (total <= HEATMAP_PAGE) return null;
  const fmt = (n: number) => n.toLocaleString(lang);
  const next = Math.min(HEATMAP_PAGE, total - shown);

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-border px-4 py-2.5 text-xs text-muted">
      <span className="tabular-nums">{t("heatmapShown", { shown: fmt(shown), total: fmt(total) })}</span>
      {next > 0 && (
        <button
          type="button"
          onClick={onMore}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-panel-2 px-2.5 py-1 font-medium text-text transition-colors duration-150 hover:border-accent hover:text-accent"
        >
          <ChevronDown size={14} aria-hidden />
          {t("loadMore", { n: fmt(next) })}
        </button>
      )}
    </div>
  );
}
