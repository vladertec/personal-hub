"use client";

import { fmtDate, staleText } from "@/lib/format";
import { useT } from "@/lib/settings";
import type { SeriesFreshness, SeriesResult } from "@/lib/types";

const DOT: Record<SeriesFreshness, string> = { current: "bg-up", delayed: "bg-warn", outdated: "bg-down" };
const ORDER: SeriesFreshness[] = ["current", "delayed", "outdated"];

/** Dot plus words, so the state never depends on colour alone. */
export function FreshnessBadge({ state, compact = false }: { state?: SeriesFreshness; compact?: boolean }) {
  const { t } = useT();
  if (!state) return null;
  const text = t(`freshness.${state}`);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" title={compact ? text : undefined}>
      <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[state]}`} />
      <span className={compact ? "sr-only" : ""}>{text}</span>
    </span>
  );
}

/** Under a chart: who publishes it. A mirror that answered in its place is named instead. */
export function SourceLine({ series, className = "" }: { series: SeriesResult[]; className?: string }) {
  const sources = new Map(series.filter((s) => s.observations.length > 0).map((s) => { const { name, url } = s.via ?? s.source; return [name, url]; }));
  if (sources.size === 0) return null;
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-xs pointer-coarse:gap-y-3 ${className}`}>
      {[...sources].map(([name, url]) => <li key={name}><a href={url} target="_blank" rel="noreferrer" className="text-accent hover:underline">{name}</a></li>)}
    </ul>
  );
}

/** The terms of the FRED API ask for this sentence, word for word. */
const FRED_NOTICE = "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.";

/** For the "i" next to a chart's name: what the numbers leave out, whether they are late or an older copy. */
export function SourceNotes({ series }: { series: SeriesResult[] }) {
  const { t, ts, lang } = useT();
  const loaded = series.filter((s) => s.observations.length > 0);
  const late = ORDER.findLast((state) => state !== "current" && loaded.some((s) => s.freshness === state));
  // The oldest copy speaks for all.
  const copy = loaded.filter((s) => s.stale).map((s) => s.fetchedAt).sort()[0];
  const gap = loaded.find((s) => s.dropped);
  return (
    <>
      {[...new Set(loaded.flatMap((s) => s.note ?? []))].map((note) => <p key={note} className="text-muted">{ts(note)}</p>)}
      {gap?.dropped && <p className="text-muted">{t("impossibleDropped", { n: gap.dropped.count, from: fmtDate(gap.dropped.from, gap.frequency, lang), to: fmtDate(gap.dropped.to, gap.frequency, lang) })}</p>}
      {late && <p><FreshnessBadge state={late} /></p>}
      {copy && <p className="text-muted">{staleText(t, lang, copy)}</p>}
      {loaded.some((s) => !s.via && s.source.url.startsWith("https://fred.stlouisfed.org/")) && <p lang="en" className="text-faint">{FRED_NOTICE}</p>}
    </>
  );
}
