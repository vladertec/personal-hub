"use client";

import { useCallback, useMemo } from "react";
import { InfoTip } from "@/components/InfoTip";
import { LazyMount } from "@/components/LazyMount";
import { Card, CardHeader, Notice, Segmented, Skeleton } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { useT } from "@/lib/settings";
import { AREAS, area, isArea, type AreaId } from "../config/areas";
import { benchmark, inArea, REPLACED, type Benchmark } from "../config/benchmarks";
import { company } from "../config/companies";
import { source } from "../config/sources";
import { areaScore } from "../domain/overview";
import { atCeiling, bestOf, standings, type Standing } from "../domain/rank";
import type { Board, Model } from "../domain/types";
import { Dot, fmtGap, fmtPrice, fmtResult, harnessKey, Sources, WithBoard } from "./bits";
import { Efficiency } from "./Efficiency";
import { Programs, Skills } from "./Harnesses";
import { Heatmap } from "./Heatmap";
import { Ranking, type Row } from "./Ranking";
import { generationFilter, useView } from "./useView";

/** Fewer models than this do not make a ranking. */
const FEW = 2;

export function TestsSection() {
  const { t, tl } = useT();
  const { get, update } = useView();
  const asked = get("dir");
  const dir: AreaId = isArea(asked) ? asked : "software";
  return (
    <>
      <Segmented label={t("bm.areas")} value={dir} onChange={(next: AreaId) => update({ dir: next, test: null })} options={AREAS.map((a) => ({ id: a.id, title: tl(a.long), label: <><span aria-hidden className="mr-1.5">{a.emoji}</span>{tl(a.title)}</> }))} />
      <WithBoard skeleton={<Skeleton className="card-hero w-full rounded-2xl" />}>{(board) => <Area key={dir} board={board} dir={dir} />}</WithBoard>
    </>
  );
}

function Area({ board, dir }: { board: Board; dir: AreaId }) {
  const { t, tl } = useT();
  const { companies, generation, get, update } = useView();
  const ofGeneration = useMemo(() => generationFilter(board.models, generation ?? "current"), [board, generation]);
  const keep = useCallback((m: Model) => companies.includes(m.company) && ofGeneration(m), [companies, ofGeneration]);
  const tests = useMemo(() => inArea(dir).filter((b) => (board.results[b.id]?.length ?? 0) > 0), [dir, board]);
  const scores = useMemo(() => (dir === "efficiency" || dir === "harness" ? [] : areaScore(board, dir, (m) => keep(m) && m.access === "open")), [board, dir, keep]);
  const lists = useMemo(() => new Map(tests.map((b) => [b.id, standings(board, b.id, keep)])), [board, tests, keep]);
  if (dir === "efficiency") return <Efficiency board={board} keep={keep} companies={companies} />;

  const asked = benchmark(get("test") ?? "");
  const picked = asked && tests.includes(asked) ? asked : tests.find((b) => lists.get(b.id)!.length > FEW) ?? tests[0];
  if (!picked) return <Notice>{t("bm.naInfo")}</Notice>;
  const pick = (id: string) => update({ test: id });
  return (
    <>
      {dir === "harness" && <div className="grid items-start gap-3 sm:gap-4 xl:grid-cols-2"><Programs board={board} /><Skills board={board} /></div>}
      <div className="grid items-start gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_19rem] 3xl:grid-cols-[minmax(0,1fr)_25rem]">
        <TestCard board={board} test={picked} list={lists.get(picked.id)!} tests={tests} onPick={pick} />
        <Card className="appear max-xl:hidden">
          <h2 className="flex items-center gap-1 px-3 pt-3 text-[15px] font-semibold">{tl(area(dir).long)}<InfoTip><p>{tl(area(dir).about)}</p></InfoTip></h2>
          <ul className="p-1.5">
            {tests.map((b) => <TestLink key={b.id} test={b} list={lists.get(b.id)!} on={b === picked} onPick={pick} />)}
          </ul>
        </Card>
      </div>
      {dir !== "harness" && <LazyMount minHeight={420}>
        <Card className="appear">
          <CardHeader title={t("bm.heatmap")} info={<><p>{t("bm.heatmapInfo")}</p>{scores.length > 0 && <p>{t("bm.scoreInfo")}</p>}</>} />
          <div className="space-y-3 p-3 sm:px-4">
            <Heatmap board={board} tests={tests} keep={keep} scores={scores} picked={picked.id} onPick={pick} />
            <Sources board={board} ids={tests.map((b) => b.source)} />
          </div>
        </Card>
      </LazyMount>}
      <Replaced />
    </>
  );
}

function TestLink({ test, list, on, onPick }: { test: Benchmark; list: Standing[]; on: boolean; onPick: (id: string) => void }) {
  const { t, lang } = useT();
  const top = list[0] as Standing | undefined;
  return (
    <li>
      <button type="button" aria-pressed={on} onClick={() => onPick(test.id)} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-panel-2 ${on ? "bg-panel-2" : ""}`}>
        <span className="truncate font-medium">{test.name}</span>
        <span className="tabular-nums">{top ? fmtResult(test.unit, top.value, lang, t) : <span className="text-faint">N/A</span>}</span>
        {top && <span className="col-span-2 flex items-center gap-1.5 truncate text-xs text-muted"><Dot company={top.who.company} className="!h-2 !w-2" />{top.who.name}{list.length === 1 && `, ${t("bm.onlyOne")}`}</span>}
      </button>
    </li>
  );
}

/** One test: what it asks, who is ahead, by how much and under which conditions. */
function TestCard({ board, test, list, tests, onPick }: { board: Board; test: Benchmark; list: Standing[]; tests: Benchmark[]; onPick: (id: string) => void }) {
  const { t, tl, lang } = useT();
  const { companies } = useView();
  // Some tests have not been taken by the current models yet. Then the earlier ones are shown, and the card says so.
  const old = list.length <= FEW ? standings(board, test.id, (m) => companies.includes(m.company)) : [];
  const shown = old.length > list.length ? old : list;
  const missing = companies.filter((id) => !shown.some((r) => r.who.company === id)).map((id) => company(id).name);
  const rows: Row[] = shown.map((r, i) => ({
    id: r.model, model: r.who, value: r.value, low: r.low, high: r.high, effort: r.effort, harness: r.harness,
    text: fmtResult(test.unit, r.value, lang, t),
    gap: i === 0 ? undefined : r.tied ? t("bm.equal") : `−${fmtGap(test.unit, r.gap, lang, t)}`,
    title: [r.cost && t("bm.perTask", { n: fmtPrice(Number(r.cost.toFixed(2)), lang) }), r.date && fmtDate(r.date, "D", lang)].filter(Boolean).join(" · ") || undefined,
  }));
  const all = bestOf(board.results[test.id] ?? []).size;
  return (
    <Card className="appear min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pt-3 sm:px-4">
        <h2 className="text-[15px] font-semibold sm:text-base max-xl:sr-only"><a href={test.url} target="_blank" rel="noreferrer" className="hover:underline">{test.name} ↗</a></h2>
        <label className="w-full xl:hidden">
          <span className="sr-only">{t("bm.test")}</span>
          <select value={test.id} onChange={(e) => onPick(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-panel-2 px-3 text-base font-semibold sm:text-sm">
            {tests.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      </div>
      <div className="space-y-3 p-3 pt-2 sm:px-4">
        <div className="copy max-w-3xl text-[13px]">
          <span className="before-tip">{tl(test.what)} <span className="text-muted short:hidden">{tl(test.why)}</span></span>
          <span className="tip-inline">
            <InfoTip>
              <p>{t(harnessKey(test) as "bm.harness.same")}. {test.conditions && tl(test.conditions)} {missing.length > 0 && shown.length > 0 && t("bm.missingCompany", { names: missing.join(", ") })}</p>
              <p className="text-muted">{t("bm.modelsTested", { n: all })}{test.by && test.by !== source(test.source).name && `. ${t("bm.testBy", { name: test.by })}`}</p>
            </InfoTip>
          </span>
        </div>
        {old.length > list.length && <Notice>{t("bm.olderOnly")}</Notice>}
        {atCeiling(test, shown) && <Notice tone="warn">{t("bm.ceiling")}</Notice>}
        {rows.length > 0 ? <Ranking key={test.id} unit={test.unit} label={test.name} rows={rows} limit={10} /> : <Notice>{t("bm.naInfo")}</Notice>}
        <div className="flex flex-wrap items-center gap-x-4 text-xs">
          <a href={test.url} target="_blank" rel="noreferrer" className="text-accent hover:underline xl:hidden">{test.name} ↗</a>
          <Sources board={board} ids={[test.source]} />
        </div>
      </div>
    </Card>
  );
}

/** Well-known tests that no longer say anything, and what stands in their place. */
function Replaced() {
  const { t, tl } = useT();
  return (
    <details className="group rounded-2xl border border-border bg-panel">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-[13px] font-medium sm:px-4"><span aria-hidden className="text-faint transition-transform group-open:rotate-90">›</span>{t("bm.replaced")}</summary>
      <ul className="grid gap-x-8 px-3 pb-3 sm:px-4 lg:grid-cols-2">
        {REPLACED.map((r) => (
          <li key={r.name} className="copy border-t border-border/60 py-2 text-[13px]">
            <span className="font-medium">{r.name}</span> <span className="text-muted">→ {r.by.map((id) => benchmark(id)?.name).join(", ")}</span>
            <span className="block text-xs text-muted">{tl(r.reason)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
