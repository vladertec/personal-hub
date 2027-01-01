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

/** Under a chart: who publishes it, the last observation and whether the next one is late. Notes only where a reader would go wrong without them. */
export function SourceLine({ series, notes: withNotes = true, className = "" }: { series: SeriesResult[]; notes?: boolean; className?: string }) {
  const { t, ts, lang } = useT();
  const loaded = series.filter((s) => s.observations.length > 0);
  if (loaded.length === 0) return null;
  // Publishers with the same last date and state share one line.
  const groups = new Map<string, { date: string; state?: SeriesFreshness; stale?: string; sources: Map<string, string>; mirrors: Set<string> }>();
  for (const name of new Set(loaded.map((s) => s.source.name))) {
    const own = loaded.filter((s) => s.source.name === name);
    const newest = own.reduce((a, b) => (a.observations.at(-1)![0] >= b.observations.at(-1)![0] ? a : b));
    const state = own.map((s) => s.freshness).reduce((a, b) => (ORDER.indexOf(b ?? "current") > ORDER.indexOf(a ?? "current") ? b : a));
    // The oldest copy speaks for the group.
    const stale = own.filter((s) => s.stale).map((s) => s.fetchedAt).sort()[0];
    const date = fmtDate(newest.observations.at(-1)![0], newest.frequency, lang);
    const key = `${date}|${state}|${stale}`;
    const group = groups.get(key) ?? { date, state, stale, sources: new Map(), mirrors: new Set() };
    group.sources.set(name, newest.source.url);
    for (const s of own) if (s.via) group.mirrors.add(s.via.name);
    groups.set(key, group);
  }
  const notes = withNotes ? [...new Set(loaded.flatMap((s) => s.note ?? []))] : [];
  const dropped = loaded.find((s) => s.dropped);
  return (
    <div className={`space-y-1 text-xs text-muted ${className}`}>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {[...groups].map(([key, g]) => (
          <li key={key} className="flex flex-wrap items-center gap-x-2">
            {[...g.sources].map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" className="text-accent hover:underline">{name}</a>)}
            {[...g.mirrors].map((name) => <span key={name}>{t("viaMirror", { name })}</span>)}
            <span>{g.date}</span>
            {g.state !== "current" && <FreshnessBadge state={g.state} />}
            {g.stale && <span className="text-warn">{staleText(t, lang, g.stale)}</span>}
          </li>
        ))}
      </ul>
      {notes.map((note) => <p key={note} className="copy max-w-3xl text-faint">{ts(note)}</p>)}
      {dropped?.dropped && <p className="copy max-w-3xl text-warn">{t("impossibleDropped", { n: dropped.dropped.count, from: fmtDate(dropped.dropped.from, dropped.frequency, lang), to: fmtDate(dropped.dropped.to, dropped.frequency, lang) })}</p>}
    </div>
  );
}
