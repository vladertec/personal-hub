"use client";

import { ArrowDown, ArrowRight, ArrowUp, ChartLine, ChevronDown, Download, Globe, type LucideIcon, Table2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { inkOf, inkVar } from "@/components/charts/inks";
import { LineChart, type LineSeries } from "@/components/charts/LineChart";
import { Sparkline } from "@/components/charts/Sparkline";
import { InfoTip } from "@/components/InfoTip";
import { SeriesTable } from "@/components/SeriesTable";
import { FreshnessBadge, SourceLine } from "@/components/SourceLine";
import { Card, Change, Emoji, Notice, Segmented, Skeleton } from "@/components/ui";
import { fmtDate, fmtPct, fmtReading, fmtShort } from "@/lib/format";
import { fetchDashboard } from "@/lib/data/load";
import { useApi, useViewState } from "@/lib/hooks";
import { changeBetween, changesInPoints, downloadText, isScale, toCsv, windowChange } from "@/lib/observations";
import { autoPeriod, PERIODS, sliceToPeriod, usefulPeriods } from "@/lib/periods";
import { flagOf, REGIONS } from "@/lib/regions";
import { useT } from "@/lib/settings";
import type { Frequency, IndicatorResponse, Observation, PeriodId, RegionId, SeriesBatchResponse, SeriesResult } from "@/lib/types";
import { yearBefore, yearVerdict, type Direction } from "@/lib/verdict";
import type { DictKey } from "@/shared/i18n";
import { getIndicator, type IndicatorDef } from "../config/indicators";
import { PLAIN } from "../config/plain";
import { regionFor } from "../config/region";
import { homeOf, type SectionDef } from "../config/sections";
import { MetalTiles } from "./MetalTiles";

const FREQ_ORDER: Frequency[] = ["D", "W", "M", "Q", "A"];
/** Enough choice to see the last months, one cycle, or everything. Prices move faster, so they get shorter windows. */
const WINDOWS: PeriodId[] = ["1y", "5y", "10y", "20y", "max"];
const PRICE_WINDOWS: PeriodId[] = ["1w", "1m", "3m", "6m", "1y", "5y", "max"];
type PanelView = "line" | "compare" | "table";
const VIEWS: Record<PanelView, { Icon: LucideIcon; text: DictKey }> = {
  line: { Icon: ChartLine, text: "view.line" },
  compare: { Icon: Globe, text: "view.bars" },
  table: { Icon: Table2, text: "view.table" },
};

const finest = (series: SeriesResult[]) =>
  series.reduce<Frequency>((best, s) => (FREQ_ORDER.indexOf(s.frequency) < FREQ_ORDER.indexOf(best) ? s.frequency : best), "A");

const seriesUrl = (key: string, region: RegionId) => `/api/indicator?key=${key}&region=${region}`;

/** Which indicator is on screen, and the region the reader asked for, both from the address. */
function useChoice(section: SectionDef) {
  const { region, regionSet, update, search } = useViewState("line");
  const keys = section.indicators ?? [];
  const asked = search.get("indicator") ?? "";
  return { keys, asked, active: keys.includes(asked) ? asked : keys[0], chosen: regionSet ? region : null, update, search };
}

/** Regions the statistic on screen has no data for stay clickable but faint: the page then says why. */
export function RegionPicker({ section }: { section: SectionDef }) {
  const { active, chosen, update } = useChoice(section);
  const { t } = useT();
  const def = getIndicator(active)!;
  return (
    <Segmented
      label={t("region")}
      value={regionFor(def, chosen)}
      onChange={(region) => update({ region })}
      options={REGIONS.map((r) => ({ id: r.id, faint: !def.regions[r.id], label: <><Emoji>{r.flag}</Emoji>{t(`region.${r.id}` as DictKey)}</>, title: t(`regionDef.${r.id}` as DictKey) }))}
    />
  );
}

/** The page's main chart, and beside it (below it on a small screen) a card per indicator that opens in its place. */
export function IndicatorSection({ section }: { section: SectionDef }) {
  const { keys, asked, active, chosen, update, search } = useChoice(section);
  const router = useRouter();
  const { t } = useT();
  const panel = useRef<HTMLDivElement>(null);
  const home = asked && !keys.includes(asked) ? homeOf(asked) : undefined;

  // An old link may still name the page an indicator used to be on.
  useEffect(() => {
    if (home) router.replace(`/world-statistics/${home.slug}?${search}`);
  }, [home, router, search]);

  const open = (key: string) => {
    update({ indicator: key === keys[0] ? undefined : key, view: undefined, range: undefined });
    // Where the cards are below the chart, a tap leads back up to it.
    const top = panel.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) panel.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_18.5rem] 3xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div ref={panel} className="scroll-mt-16">
        <IndicatorPanel key={active} def={getIndicator(active)!} section={section} />
      </div>
      {section.kind === "metals" ? (
        <MetalTiles active={active} onSelect={open} />
      ) : (
        <ul aria-label={t("moreIndicators")} className="flex flex-wrap gap-2 xl:flex-col xl:flex-nowrap">
          {keys.map((key) => {
            const def = getIndicator(key)!;
            return <IndicatorCard key={key} wide={keys.length % 4 === 1 || keys.length % 3 === 0} def={def} region={regionFor(def, chosen)} active={key === active} onSelect={() => open(key)} />;
          })}
        </ul>
      )}
    </div>
  );
}

const DIRECTION: Record<Direction, { Icon: typeof ArrowUp; className: string }> = {
  better: { Icon: ArrowUp, className: "text-up" },
  worse: { Icon: ArrowDown, className: "text-down" },
  same: { Icon: ArrowRight, className: "text-muted" },
};

/** Healthier or not than a year ago. The arrow means better or worse, never higher or lower. */
function Verdict({ def, series }: { def: IndicatorDef; series: SeriesResult }) {
  const { t } = useT();
  const plain = PLAIN[def.key];
  const verdict = useMemo(() => yearVerdict(series.observations, series.frequency, plain.good, plain.target), [series, plain]);
  if (!verdict) return null;
  const { Icon, className } = DIRECTION[verdict];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium ${className}`} title={t("sinceYear")}>
      <Icon size={13} strokeWidth={2.4} aria-hidden />
      {t(`verdict.${verdict}`)}
    </span>
  );
}

/**
 * `wide` puts three in a row on a tablet, otherwise four. The last row always fills its width.
 * Beside the chart the cards share its height equally, and only one with more text is taller.
 */
function IndicatorCard({ def, region, active, wide, onSelect }: { def: IndicatorDef; region: RegionId; active: boolean; wide: boolean; onSelect: () => void }) {
  const { t, tl, ts, lang } = useT();
  const { data, previous } = useApi<IndicatorResponse>(seriesUrl(def.key, region));
  const s = (data ?? previous)?.series.find((x) => x.observations.length > 0);
  const last = s?.observations.at(-1);
  const spark = useMemo(() => (s ? sliceToPeriod(s.observations, autoPeriod(s.frequency), s.frequency) : []), [s]);
  const change = def.price ? windowChange(spark) : null;
  // Among the world figures some cover less: one country, a group or one strait. The card says so unless its title does.
  const covers = region === "world" && s && !s.geography.startsWith("World") && !def.title.en.includes(s.geography) ? ts(s.geography) : null;

  return (
    <li className={`min-w-0 grow basis-[calc(50%-0.25rem)] xl:basis-0 ${wide ? "sm:max-xl:basis-[30%]" : "sm:max-xl:basis-[22%]"}`}>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        style={def.ink && ({ "--tone": inkVar(def.ink) } as CSSProperties)}
        className={`flex h-full w-full flex-col justify-between gap-1.5 rounded-2xl border px-3 py-2.5 text-left transition-colors duration-150 ${
          active ? "border-[var(--tone)] bg-[color-mix(in_srgb,var(--tone)_9%,var(--panel))]" : "border-border bg-panel hover:border-[color-mix(in_srgb,var(--tone)_50%,var(--border))]"
        }`}
      >
        <span className="flex w-full items-start gap-1.5 text-[13px] leading-snug">
          <span aria-hidden>{PLAIN[def.key].emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 break-words font-medium max-[359px]:hyphens-auto">{tl(def.title)}</span>
            {covers && <span className="block truncate text-xs text-muted">{covers}</span>}
          </span>
          {region !== "world" && <span title={t(`region.${region}` as DictKey)}>{flagOf(region)}<span className="sr-only">{t(`region.${region}` as DictKey)}</span></span>}
        </span>
        {s && last ? (
          <span className="flex w-full items-end gap-2">
            <span className="shrink-0">
              <span className="block text-lg font-semibold tabular-nums leading-tight">{change !== null ? <Change value={change}>{fmtPct(change, lang)}</Change> : <>{fmtReading(last[1], s.observations, lang)}{s.unit.startsWith("%") ? "%" : ""}</>}</span>
              {change !== null ? <span className="text-xs text-muted">{t("sinceYear").toLowerCase()}</span> : <Verdict def={def} series={s} />}
            </span>
            <span className="ml-auto w-20 min-w-0 3xl:w-1/2 3xl:[&>svg]:!h-14"><Sparkline points={spark} height={28} signed={def.price} /></span>
          </span>
        ) : data ? (
          <span className="text-xs text-down">{t("error")}</span>
        ) : (
          <Skeleton className="h-10 w-full" />
        )}
      </button>
    </li>
  );
}

function IndicatorPanel({ def, section }: { def: IndicatorDef; section: SectionDef }) {
  const { chosen, update, search } = useChoice(section);
  const { t, tl, tp, ts, lang } = useT();
  const plain = PLAIN[def.key];
  const region = regionFor(def, chosen);
  const views: PanelView[] = def.compare?.length ? ["line", "compare", "table"] : ["line", "table"];
  const view = views.find((v) => v === search.get("view")) ?? "line";
  const comparing = view === "compare";
  const missing = chosen !== null && region !== chosen;

  const own = useApi<IndicatorResponse>(seriesUrl(def.key, region));
  const across = useApi<IndicatorResponse>(comparing ? `/api/indicator?key=${def.key}&compare=1` : null);
  // Without data for the chosen region this answer carries only the reason.
  const gap = useApi<IndicatorResponse>(missing ? seriesUrl(def.key, chosen) : null);
  const request = comparing ? across : own;
  const response = request.data ?? request.previous;
  const series = useMemo(() => (response?.series ?? []).filter((s) => s.observations.length > 0), [response]);
  const failed = (response?.series ?? []).filter((s) => s.observations.length === 0);

  const frequency = finest(series);
  const periods = useMemo(() => {
    if (series.length === 0) return [];
    const first = series.map((s) => s.observations[0][0]).sort()[0];
    const last = series.map((s) => s.observations.at(-1)![0]).sort().at(-1)!;
    const windows = def.price && frequency === "D" ? PRICE_WINDOWS : WINDOWS;
    return usefulPeriods(frequency, first, last).filter((p) => windows.includes(p));
  }, [series, frequency, def]);
  const wanted = search.get("range");
  const period = nearestPeriod(PERIODS.find((p) => p.id === wanted)?.id ?? (comparing && frequency === "A" ? "20y" : autoPeriod(frequency)), periods);

  const lines: LineSeries[] = useMemo(
    () =>
      series.map((s, i) => {
        const points = sliceToPeriod(s.observations, period, s.frequency);
        // A share index alone is green after a rise and red after a fall, like every price change on the page.
        const ink = inkOf(s.label, series.length === 1) ?? (comparing || i > 0 ? undefined : def.price ? ((windowChange(points) ?? 0) < 0 ? "down" : "up") : def.ink);
        return { name: ts(s.label), points, unit: ts(s.unit), frequency: s.frequency, ink };
      }),
    [series, period, ts, def, comparing],
  );
  const viewOption = (id: PanelView) => {
    const { Icon, text } = VIEWS[id];
    return { id, title: t(text), label: <><Icon size={16} aria-hidden className="min-[90rem]:hidden" /><span className="max-[90rem]:sr-only">{t(text)}</span></> };
  };
  const main = lines.filter((l) => l.unit === lines[0].unit || (comparing && def.price));
  const others = lines.filter((l) => !main.includes(l));

  // "Euro area", "G20" or "OECD" is more exact than the button that was pressed.
  const areas = [...new Set(series.map((s) => s.geography))];
  const regionName = !comparing && areas.length === 1 ? ts(areas[0]) : t(`region.${region}` as DictKey);
  const title = comparing ? (def.compareTitle ? tl(def.compareTitle) : t("compareRegions")) : regionName;

  const [saving, setSaving] = useState<"busy" | "failed" | null>(null);
  const saveCsv = async () => {
    // The chart gets a lighter copy of long daily histories. The file has every day.
    const ids = (def.regions[region] ?? []).map((_, i) => (i === 0 ? `${def.key}.${region}` : `${def.key}.${region}.${i}`));
    setSaving("busy");
    const full = comparing ? null : await (fetchDashboard(`/api/series?ids=${ids.join(",")}`) as Promise<SeriesBatchResponse>).catch(() => undefined);
    setSaving(full === undefined ? "failed" : null);
    if (full === undefined) return;
    const rows = full ? Object.values(full.series) : series;
    downloadText(`${def.key}-${comparing ? "compare" : region}.csv`, toCsv(rows.map((s) => ({ name: s.label, unit: s.unit, points: s.observations }))));
  };
  const notes = comparing ? [] : [...new Set(series.flatMap((s) => s.note ?? []))];

  return (
    <Card className="flex h-full flex-col">
      {/* As tall as with the download button, which comes with the data. */}
      <div className="flex items-start gap-2 px-3 pt-3 sm:min-h-11 sm:px-4 sm:pointer-coarse:min-h-13">
        <h2 className="min-w-0 flex-1 text-[15px] font-semibold leading-snug sm:text-base">
          {tl(def.title)}{" "}
          <span className="before-tip ml-1 whitespace-nowrap font-normal text-muted">{!comparing && <Emoji>{flagOf(region)}</Emoji>}{title}</span>
          <span className="tip-inline"><InfoTip><p>{tl(plain.text)}</p>{notes.map((note) => <p key={note} className="text-muted">{ts(note)}</p>)}</InfoTip></span>
        </h2>
        {series.length > 0 && (
          <button type="button" onClick={() => void saveCsv()} disabled={saving === "busy"} aria-label={t("downloadCsv")} title={t("downloadCsv")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-panel-2 hover:text-text max-sm:hidden pointer-coarse:h-10 pointer-coarse:w-10">
            <Download size={15} aria-hidden />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 px-3 pb-3 sm:px-4">
        {missing && !comparing && (
          <Notice>
            <span className="font-medium text-text">{t("regionShown", { asked: t(`region.${chosen}` as DictKey), shown: regionName })}</span> {tl(gap.data?.note)}
          </Notice>
        )}
        {!response && !request.error ? (
          <PanelSkeleton />
        ) : !response || series.length === 0 ? (
          <Retry onRetry={request.retry} />
        ) : (
          <div className="appear flex flex-1 flex-col gap-3" aria-busy={request.loading}>
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2.5">
              {comparing ? <p className="text-[13px] text-muted">{def.price ? t("allFromStart") : !def.compareTitle && t("compareHint")}</p> : <Reading def={def} series={series[0]} points={lines[0].points} period={period} named={main.length > 1} />}
              {/* On a phone both stay in one row: the windows scroll. Below a wide screen the views are icons. */}
              <div className="flex max-w-full items-center gap-2 max-sm:w-full max-sm:justify-between sm:flex-wrap">
                {periods.length > 1 && <Segmented size="sm" label={t("period")} value={period} onChange={(p) => update({ range: p })} options={periods.map((id) => ({ id, label: tp(id) }))} />}
                <Segmented size="sm" fixed label={t("view")} value={view} onChange={(v) => update({ view: v === "line" ? undefined : v })} options={views.map(viewOption)} />
              </div>
            </div>
            {view === "table" ? (
              <SeriesTable series={lines} />
            ) : (
              <>
                {def.columns && !comparing ? (
                  <ColumnChart
                    hero
                    label={`${tl(def.title)}, ${title}`}
                    format={(v) => fmtPct(v, lang)}
                    columns={main[0].points.map(([d, v]) => ({ id: d, label: fmtDate(d, frequency, lang), value: v, tick: d.slice(5, 7) === "01" ? d.slice(0, 4) : undefined }))}
                  />
                ) : (
                <LineChart
                  hero
                  series={main}
                  normalize={comparing && def.price}
                  tone={section.tone}
                  scale={def.scale}
                  baseline={def.price ? (main.length === 1 ? main[0].points[0]?.[1] : undefined) : def.baseline}
                  label={`${tl(def.title)}, ${title}`}
                />
                )}
                {others.length > 0 && (
                  <details className="group rounded-xl border border-border">
                    <Summary>{t("alsoMeasured", { list: others.map((l) => l.name).join(", ") })}</Summary>
                    <div className="p-3 pt-0"><LineChart series={others} tone={section.tone} height={220} /></div>
                  </details>
                )}
              </>
            )}
            {saving === "failed" && <Notice tone="error">{t("error")} <button type="button" className="underline" onClick={() => void saveCsv()}>{t("retry")}</button></Notice>}
            {failed.length > 0 && <Notice tone="warn">{t("loadedPartly", { n: failed.length, total: failed.length + series.length })}: {failed.map((s) => ts(s.label)).join(", ")}</Notice>}
          </div>
        )}
        {/* A comparison has a source per country. One line each would be a list nobody reads. */}
        {series.length > 0 && <SourceLine series={comparing ? series.slice(0, 1) : series} notes={false} className="mt-auto" />}
      </div>
    </Card>
  );
}

function Summary({ children }: { children: React.ReactNode }) {
  return (
    <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 px-3 text-[13px] text-muted transition-colors hover:text-text [&::-webkit-details-marker]:hidden">
      <ChevronDown size={15} aria-hidden className="mr-1 shrink-0 -rotate-90 transition-transform group-open:rotate-0 motion-reduce:transition-none" />
      {children}
    </summary>
  );
}

function Retry({ onRetry }: { onRetry: () => void }) {
  const { t } = useT();
  return (
    <Notice tone="error">
      {t("error")} <button type="button" className="underline" onClick={onRetry}>{t("retry")}</button>
    </Notice>
  );
}

/** The chosen window when it suits this series, otherwise the next longer one, otherwise everything. */
function nearestPeriod(wanted: PeriodId, periods: PeriodId[]): PeriodId {
  if (periods.includes(wanted)) return wanted;
  const order = PERIODS.map((p) => p.id);
  return periods.find((p) => order.indexOf(p) > order.indexOf(wanted)) ?? "max";
}

/** The answer in one line. For prices it is the change over the chosen window, for everything else the latest value and the last year. */
function Reading({ def, series, points, period, named }: { def: IndicatorDef; series: SeriesResult; points: Observation[]; period: PeriodId; named: boolean }) {
  const { t, tl, tp, ts, lang } = useT();
  const obs = series.observations;
  const last = obs.at(-1)!;
  const year = yearBefore(obs, series.frequency);
  const delta = year && changeBetween(year[1], last[1], series.unit);
  const when = <span className="inline-flex items-center gap-1.5 whitespace-nowrap">{fmtDate(last[0], series.frequency, lang)} <FreshnessBadge state={series.freshness} compact /></span>;

  if (def.price) {
    const change = windowChange(points);
    const over = <span className="text-[13px] text-muted">{t("overWindow", { period: tp(period) })}</span>;
    // The points of an index mean nothing by themselves. A price in money does.
    const inMoney = !isScale(series.unit);
    return (
      <div>
        {inMoney ? (
          <>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-3xl font-semibold tabular-nums leading-9">{fmtReading(last[1], obs, lang)}</span>
              <span className="text-[13px] text-muted">{ts(series.unit)}</span>
            </p>
            <p className="flex flex-wrap items-baseline gap-x-1.5 text-[13px]">
              <Change value={change}><span className="font-semibold">{fmtPct(change, lang)}</span></Change>{over}<span className="ml-1 text-xs text-muted">{when}</span>
            </p>
          </>
        ) : (
          <>
            <p className="flex items-baseline gap-2"><Change value={change}><span className="text-3xl font-semibold leading-9">{fmtPct(change, lang)}</span></Change>{over}</p>
            <p className="flex flex-wrap gap-x-2 text-xs text-muted">
              {def.reference && <Reference def={getIndicator(def.reference)!} period={period} name={tl(getIndicator(def.reference)!.title)} />}
              {when}
            </p>
          </>
        )}
      </div>
    );
  }
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2.5">
        <span className="text-3xl font-semibold tabular-nums leading-9">{fmtReading(last[1], obs, lang)}{series.unit.startsWith("%") ? "%" : ""}</span>
        {delta !== null && <span className="text-[13px] tabular-nums text-muted">{t("overYear", { v: `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${fmtShort(Math.abs(delta), lang)}${changesInPoints(series.unit) ? "" : "%"}` })}</span>}
        <Verdict def={def} series={series} />
      </p>
      <p className="flex flex-wrap gap-x-2 text-xs text-muted">
        {named ? <span>{ts(series.label)}</span> : !isScale(series.unit) && series.unit !== "%" && <span>{ts(series.unit)}</span>}
        {when}
      </p>
    </div>
  );
}

/** How the whole market did over the same window, so a rise of the sector can be told from a rise of everything. */
function Reference({ def, period, name }: { def: IndicatorDef; period: PeriodId; name: string }) {
  const { lang } = useT();
  const { data } = useApi<IndicatorResponse>(seriesUrl(def.key, "world"));
  const s = data?.series[0];
  const change = s ? windowChange(sliceToPeriod(s.observations, period, s.frequency)) : null;
  return change === null ? null : <span className="tabular-nums">{name}: {fmtPct(change, lang)}</span>;
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2.5">
        <Skeleton className="h-[3.25rem] w-48" />
        <Skeleton className="h-8 w-64 pointer-coarse:h-10" />
      </div>
      <Skeleton className="chart-hero w-full" />
      <Skeleton className="h-4 w-56" />
    </div>
  );
}
