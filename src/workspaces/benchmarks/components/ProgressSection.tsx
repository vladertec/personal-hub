"use client";

import { useMemo } from "react";
import { LazyMount } from "@/components/LazyMount";
import { Card, CardHeader, Change, Skeleton } from "@/components/ui";
import { fmtDate, fmtNumber, fmtPct, fmtTick } from "@/lib/format";
import { timeTicks } from "@/components/charts/timeTicks";
import { useT } from "@/lib/settings";
import { AREAS } from "../config/areas";
import { benchmark, BENCHMARKS } from "../config/benchmarks";
import { COMPANIES, company, companyVar, type CompanyId } from "../config/companies";
import { blended, predecessor } from "../domain/catalog";
import { byRelease, cheapestAt, periods, reigns, type Point } from "../domain/progress";
import type { Board, Model } from "../domain/types";
import { Dot, fmtPrice, ModelName, Sources, SpanFilter, WithBoard } from "./bits";
import { History, timeAxis } from "./History";
import { Plot, type Axis, type Mark, type Path } from "./Plot";
import { SPANS, useView } from "./useView";

const DAY = 86_400_000;
/** The joined index of Epoch, next to the ids of single tests. */
const INDEX = "index";
/** A test with fewer models says more about who was tested than about who led. */
const ENOUGH = 20;

export function ProgressSection() {
  return <WithBoard skeleton={<Skeleton className="card-hero w-full rounded-2xl" />}>{(board) => <Progress board={board} />}</WithBoard>;
}

function Progress({ board }: { board: Board }) {
  const { companies, span, get, update } = useView();
  const days = SPANS[span ?? "1y"];
  const asked = get("test");
  const picked = asked && (board.results[asked]?.length ?? 0) > 2 ? asked : INDEX;
  return (
    <>
      <Leadership board={board} days={days} picked={picked} onPick={(id) => update({ test: id === INDEX ? null : id })} />
      <TestHistory board={board} companies={companies} days={days} picked={picked} onPick={(id) => update({ test: id === INDEX ? null : id })} />
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-2">
        <LazyMount minHeight={420}><Generations board={board} companies={companies} /></LazyMount>
        <LazyMount minHeight={420}><Cheaper board={board} /></LazyMount>
      </div>
    </>
  );
}

const pointsOf = (board: Board, id: string): Point[] => (id === INDEX ? board.index : byRelease(board, id));

/** Who was first and when: one strip for the joined index and one for each of the larger tests. */
function Leadership({ board, days, picked, onPick }: { board: Board; days: number; picked: string; onPick: (id: string) => void }) {
  const { t, tl, lang } = useT();
  const { span } = useView();
  const rows = useMemo(() => {
    const large = BENCHMARKS.filter((b) => new Set(board.results[b.id]?.map((r) => r.model)).size >= ENOUGH);
    const chosen = AREAS.flatMap((a) => large.filter((b) => b.areas[0] === a.id).slice(0, 2));
    return [INDEX, ...chosen.map((b) => b.id)].map((id) => ({ id, spans: periods(reigns(pointsOf(board, id).filter((p) => !p.limited))) }));
  }, [board]);
  const to = Date.parse(board.fetchedAt);
  const from = Math.max(to - days * DAY, Date.parse(rows[0].spans[0].from));
  const at = (iso: string | null) => (100 * (Math.min(to, Math.max(from, iso ? Date.parse(iso) : to)) - from)) / (to - from);

  const lead = rows[0].spans.at(-1)!;
  const held = new Map<CompanyId, number>();
  for (const s of rows[0].spans) held.set(s.company, (held.get(s.company) ?? 0) + at(s.to) - at(s.from));
  const ticks = timeTicks(from, to, 6, false, 28 * DAY);

  return (
    <Card className="appear">
      <CardHeader title={t("bm.whoLed")} info={<><p>{t("bm.whoLedInfo")}</p><p>{t("bm.whoLedInfo2")}</p></>} right={<SpanFilter value={span ?? "1y"} />} />
      <div className="space-y-3 p-3 sm:px-4">
        <p className="copy text-[13px] text-muted">
          <span className="inline-flex items-center gap-2 text-lg font-semibold text-text"><Dot company={lead.company} />{company(lead.company).name}</span>{" "}
          {t("bm.leadsSince", { date: fmtDate(lead.from, "D", lang) })}{" "}
          {t("bm.heldFor")}: {COMPANIES.filter((c) => held.get(c.id)).sort((a, b) => held.get(b.id)! - held.get(a.id)!).map((c, i) => <span key={c.id}>{i > 0 && ", "}<span className="text-text">{c.name} {Math.round(held.get(c.id)!)}%</span></span>)}
        </p>
        <div data-chart role="group" aria-label={t("bm.whoLed")} className="grid grid-cols-[fit-content(8.75rem)_minmax(0,1fr)] gap-x-2.5 sm:gap-x-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
          {rows.map(({ id, spans }) => {
            const main = id === INDEX;
            return (
              <button key={id} type="button" aria-pressed={picked === id} onClick={() => onPick(id)} title={main ? t("bm.indexInfo") : tl(benchmark(id)!.what)} className={`col-span-2 grid grid-cols-subgrid items-center rounded-lg text-left transition-colors hover:bg-panel-2/60 ${main ? "mb-1.5 py-1" : "py-[3px] max-sm:py-1.5"} ${picked === id ? "bg-panel-2/60" : ""}`}>
                <span className={`truncate pl-1.5 text-[13px] ${main ? "font-semibold" : "text-muted"} ${picked === id ? "!text-text" : ""}`}>{main ? t("bm.allTogether") : benchmark(id)!.name}</span>
                <span className={`relative block overflow-hidden rounded-md bg-panel-2 ${main ? "h-9" : "h-5"}`}>
                  {spans.filter((s) => at(s.to) > at(s.from)).map((s) => {
                    const width = at(s.to) - at(s.from);
                    const names = s.records.filter((r) => at(r.to) > at(r.from)).map((r) => r.name);
                    return (
                      <span key={s.from} title={`${company(s.company).name}: ${names.join(", ")}\n${fmtDate(s.from, "D", lang)} – ${s.to ? fmtDate(s.to, "D", lang) : t("bm.now")}`} className="absolute inset-y-0 flex items-center overflow-hidden border-r-2 border-panel px-1.5 text-[11px] font-medium text-black/85 last:border-r-0" style={{ left: `${at(s.from)}%`, width: `${width}%`, background: companyVar(s.company) }}>
                        {main && width > 9 && <span className="truncate max-sm:hidden">{names.at(-1)}</span>}
                      </span>
                    );
                  })}
                </span>
              </button>
            );
          })}
          <span aria-hidden />
          <span aria-hidden className="relative mt-1 h-4 text-[11px] text-muted">{ticks.map((v) => <span key={v} className="absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0 last:-translate-x-full" style={{ left: `${(100 * (v - from)) / (to - from)}%` }}>{fmtTick(v, false, lang)}</span>)}</span>
        </div>
        <Sources board={board} ids={["epoch", ...rows.slice(1).map((r) => benchmark(r.id)!.source)]} />
      </div>
    </Card>
  );
}

function TestHistory({ board, companies, days, picked, onPick }: { board: Board; companies: CompanyId[]; days: number; picked: string; onPick: (id: string) => void }) {
  const { t, tl } = useT();
  const test = benchmark(picked);
  const points = useMemo(() => pointsOf(board, picked), [board, picked]);
  const title = test?.name ?? t("bm.indexOverTime");
  return (
    <Card className="appear">
      <CardHeader
        title={title}
        info={test ? <><p>{tl(test.what)}</p><p>{t("bm.historyInfo")}</p></> : <><p>{t("bm.indexInfo")}</p><p>{t("bm.indexInfo2")}</p></>}
        right={
          <label>
            <span className="sr-only">{t("bm.test")}</span>
            <select value={picked} onChange={(e) => onPick(e.target.value)} className="h-9 max-w-[min(18rem,80vw)] rounded-lg border border-border bg-panel-2 px-2.5 text-base sm:text-xs">
              <option value={INDEX}>{t("bm.allTogether")}</option>
              {AREAS.map((a) => {
                const own = BENCHMARKS.filter((b) => b.areas[0] === a.id && new Set(board.results[b.id]?.map((r) => r.model)).size > 5);
                return own.length > 0 && <optgroup key={a.id} label={tl(a.long)}>{own.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</optgroup>;
              })}
            </select>
          </label>
        }
      />
      <div className="space-y-3 p-3 sm:px-4">
        <History key={picked} board={board} points={points} companies={companies} days={days} unit={test?.unit} label={title} />
        <Sources board={board} ids={[test?.source ?? "epoch"]} />
      </div>
    </Card>
  );
}

/** Every current model against the one it replaced: what it gained and what happened to the price. */
function Generations({ board, companies }: { board: Board; companies: CompanyId[] }) {
  const { t, lang } = useT();
  const rows = useMemo(() => board.models.filter((m) => m.current && m.index && companies.includes(m.company)).flatMap((m) => {
    const before = predecessor(m, board.models);
    return before?.index ? [{ m, before, gain: m.index!.value - before.index.value, price: m.price && before.price ? 100 * (blended(m.price) / blended(before.price) - 1) : null }] : [];
  }).sort((a, b) => b.gain - a.gain), [board, companies]);
  if (!rows.length) return null;
  const ends = rows.flatMap((r) => [r.m.index!.value, r.before.index!.value]);
  const [from, to] = [Math.min(...ends) - 1, Math.max(...ends) + 1];
  const at = (m: Model) => `${(100 * (m.index!.value - from)) / (to - from)}%`;
  return (
    <Card className="appear h-full">
      <CardHeader title={t("bm.newAgainstOld")} info={<><p>{t("bm.newAgainstOldInfo")}</p><p>{t("bm.indexInfo")}</p></>} />
      <div className="space-y-3 p-3 sm:px-4">
        <ul data-chart>
          <li aria-hidden className="grid grid-cols-[minmax(0,1fr)_2.75rem_3.25rem] gap-x-3 pb-1 text-[11px] text-muted sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2.75rem_3.25rem]"><span className="max-sm:hidden" /><span className="flex justify-between"><span>{Math.round(from)}</span><span>{Math.round(to)}</span></span><span className="text-right">{t("bm.c.index")}</span><span className="text-right">{t("bm.priceShort")}</span></li>
          {rows.map(({ m, before, gain, price }) => (
            <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_2.75rem_3.25rem] items-center gap-x-3 py-1.5 text-[13px] sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2.75rem_3.25rem]" title={`${before.name}: ${fmtNumber(before.index!.value, 1, lang)} → ${m.name}: ${fmtNumber(m.index!.value, 1, lang)}`}>
              <span className="min-w-0"><ModelName model={m} className="font-medium leading-tight" /><span className="block truncate pl-4 text-[11px] leading-tight text-muted">{t("bm.against", { model: before.name })}</span></span>
              <span aria-hidden className="relative h-4 max-sm:order-last max-sm:col-span-full">
                <span className="absolute inset-x-0 top-1/2 h-px bg-border/70" />
                <span className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full opacity-50" style={{ left: `min(${at(before)}, ${at(m)})`, width: `${(100 * Math.abs(gain)) / (to - from)}%`, background: companyVar(m.company) }} />
                <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-panel" style={{ left: at(before), borderColor: companyVar(m.company) }} />
                <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: at(m), background: companyVar(m.company) }} />
              </span>
              <span className="text-right font-semibold tabular-nums"><Change value={gain}>{gain >= 0 ? "+" : "−"}{fmtNumber(Math.abs(gain), 1, lang)}</Change></span>
              <span className="text-right text-xs tabular-nums text-muted">{price == null ? "N/A" : Math.abs(price) < 0.5 ? "=" : fmtPct(Math.round(price), lang).replace(/[.,]0/, "")}</span>
            </li>
          ))}
        </ul>
        <Sources board={board} ids={["epoch", "models-dev"]} />
      </div>
    </Card>
  );
}

const LEVELS = 4;
const SHADES = [100, 78, 58, 40];

/** How fast a level of ability gets cheap. */
function Cheaper({ board }: { board: Board }) {
  const { t, lang } = useT();
  const drawn = useMemo(() => {
    const best = Math.max(...board.models.flatMap((m) => (m.index && m.price && m.access === "open" ? m.index.value : [])));
    const top = Math.floor(best / 5) * 5;
    const levels = Array.from({ length: LEVELS }, (_, i) => top - 5 * i).map((level) => ({ level, line: cheapestAt(board.models, level) })).filter((l) => l.line.length);
    const to = Date.parse(board.fetchedAt);
    const from = Math.min(...levels.map((l) => Date.parse(l.line[0].date))) - 20 * DAY;
    // Several levels can fall to the same model on the same day. One dot is enough.
    const seen = new Set<string>();
    const paths: Path[] = levels.map(({ level, line }, i) => ({ id: String(level), step: true, width: 2, color: `color-mix(in srgb, var(--tone) ${SHADES[i]}%, var(--panel-2))`, label: String(level), points: [...line.map((p) => ({ x: Date.parse(p.date), y: p.price })), { x: to, y: line.at(-1)!.price }] }));
    const marks: Mark[] = levels.flatMap(({ level, line }, i) => line.filter((p) => !seen.has(p.model.id) && seen.add(p.model.id)).map((p) => ({
      id: `${level}-${p.model.id}`, x: Date.parse(p.date), y: p.price, color: companyVar(p.model.company), label: p.model.short, size: 4.5,
      tip: (
        <>
          <p className="flex items-center gap-1.5 font-semibold"><Dot company={p.model.company} />{p.model.name}</p>
          <p>{t("bm.levelFor", { level: levels.filter((l) => l.line.some((q) => q.model.id === p.model.id)).map((l) => l.level).join(", ") || String(levels[i].level), price: fmtPrice(p.price, lang) })}</p>
          <p className="text-muted">{fmtDate(p.date, "D", lang)}</p>
        </>
      ),
    })));
    const prices = paths.flatMap((p) => p.points.map((q) => q.y));
    const y: Axis = { kind: "log", domain: [Math.min(...prices) / 1.6, Math.max(...prices) * 1.6], format: (v) => fmtPrice(v, lang), name: t("bm.pricePerMillion") };
    // The fall of the lowest level that has one says it best.
    const fall = [...levels].reverse().find((l) => l.line.length > 1);
    return { marks, paths, x: timeAxis(from, to, lang), y, fall };
  }, [board, lang, t]);
  const { fall } = drawn;
  return (
    <Card className="appear flex h-full flex-col">
      <CardHeader title={t("bm.cheaper")} info={<><p>{t("bm.cheaperInfo")}</p><p>{t("bm.blendedInfo")}</p></>} />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        {fall && <p className="copy text-[13px] text-muted">{t("bm.cheaperFall", { level: fall.level, before: fmtPrice(fall.line[0].price, lang), from: fmtDate(fall.line[0].date, "M", lang), after: fmtPrice(fall.line.at(-1)!.price, lang), to: fmtDate(fall.line.at(-1)!.date, "M", lang) })}</p>}
        <Plot hero label={t("bm.cheaper")} marks={drawn.marks} paths={drawn.paths} x={drawn.x} y={drawn.y} />
        <Sources board={board} ids={["epoch", "models-dev"]} className="mt-auto" />
      </div>
    </Card>
  );
}
