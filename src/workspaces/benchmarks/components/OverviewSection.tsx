"use client";

import { useCallback, useMemo, useState, type CSSProperties } from "react";
import { NavLink } from "@/components/NavLink";
import { Card, CardHeader, Segmented, Skeleton } from "@/components/ui";
import { LazyMount } from "@/components/LazyMount";
import { fmtDate, fmtNumber, fmtShort } from "@/lib/format";
import { useT } from "@/lib/settings";
import { area } from "../config/areas";
import { COMPANIES, company, companyVar, type CompanyId } from "../config/companies";
import { SCENARIOS } from "../config/scenarios";
import type { SourceId } from "../config/sources";
import { areaLeads, areaScores, entries, flagships, indicators, leader, SCORED, verdict, type AreaScores, type Entry, type Indicator } from "../domain/overview";
import { advise, available } from "../domain/recommend";
import type { Board, Model } from "../domain/types";
import { Dot, fmtPrice, fmtPrices, fmtTimes, fmtTokens, ModelName, Sources, SpanFilter, WithBoard } from "./bits";
import { History } from "./History";
import { PriceChart } from "./PriceChart";
import { ModelTable } from "./ModelTable";
import { News } from "./News";
import { Radar } from "./Radar";
import { SPANS, useView } from "./useView";

const FIRST_ROW = "grid gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_18.5rem] 3xl:grid-cols-[minmax(0,1fr)_23rem]";

export function OverviewSection() {
  return (
    <WithBoard
      skeleton={
        <div className={FIRST_ROW}>
          <Skeleton className="card-hero w-full rounded-2xl" />
          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-1 xl:grid-rows-3">{COMPANIES.map((c) => <Skeleton key={c.id} className="h-32 w-full rounded-2xl xl:h-full" />)}</div>
        </div>
      }
    >
      {(board) => <Overview board={board} />}
    </WithBoard>
  );
}

function Overview({ board }: { board: Board }) {
  const { t } = useT();
  const { companies } = useView();
  const scores = useMemo(() => areaScores(board), [board]);
  const now = useCallback((m: Model) => m.current && companies.includes(m.company), [companies]);
  const tops = useMemo(() => flagships(board.models), [board]);
  return (
    <>
      <div className={FIRST_ROW}>
        <Leader board={board} />
        <CompanyTiles board={board} scores={scores} tops={tops} />
      </div>
      <Tasks board={board} />
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_25rem] 3xl:grid-cols-[minmax(0,1fr)_34rem]">
        <Leaders board={board} scores={scores} tops={tops} />
        <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
          <Shapes scores={scores} tops={tops.filter((m) => companies.includes(m.company))} />
          <Card className="appear flex min-w-0 flex-1 flex-col">
            <CardHeader title={t("bm.valueMap")} info={<><p>{t("bm.valueMapInfo")}</p><p>{t("bm.blendedInfo")}</p></>} />
            <div className="flex flex-1 flex-col p-3 sm:px-4"><PriceChart board={board} keep={now} height={270} /></div>
          </Card>
        </div>
      </div>
      <LazyMount minHeight={600}>
        <ModelTable board={board} scores={scores} companies={companies} />
      </LazyMount>
      <LazyMount minHeight={400}>
        <News board={board} />
      </LazyMount>
    </>
  );
}

/** The answer to "who leads" in one line, and the whole race under it. */
function Leader({ board }: { board: Board }) {
  const { t, lang } = useT();
  const { companies, span } = useView();
  const mine = useMemo(() => verdict(board.models.filter((m) => companies.includes(m.company))), [board, companies]);
  const period = span ?? "1y";
  return (
    <Card className="appear flex min-w-0 flex-col">
      <CardHeader title={t("bm.strongest")} info={<><p>{t("bm.indexInfo")}</p><p>{t("bm.indexInfo2")}</p></>} right={<SpanFilter value={period} />} />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        {mine && (
          <div className="space-y-1">
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="inline-flex items-center gap-2 text-xl font-semibold sm:text-2xl"><Dot company={mine.best.company} className="!h-3 !w-3" />{mine.best.name}</span>
              <span className="text-lg font-semibold tabular-nums">{fmtNumber(mine.best.index!.value, 1, lang)}</span>
            </p>
            <p className="copy text-[13px] text-muted">
              {mine.rival && t(mine.tied ? "bm.leadTied" : "bm.leadClear", { rival: mine.rival.name, gap: fmtNumber(mine.gap, 1, lang) })}
              {mine.closed[0] && ` ${t("bm.leadClosed", { model: mine.closed[0].name, value: fmtNumber(mine.closed[0].index!.value, 1, lang) })}`}
            </p>
          </div>
        )}
        <History board={board} points={board.index} companies={companies} days={SPANS[period]} label={t("bm.indexOverTime")} />
        <Sources board={board} ids={["epoch"]} className="mt-auto" />
      </div>
    </Card>
  );
}

function CompanyTiles({ board, scores, tops }: { board: Board; scores: AreaScores; tops: Model[] }) {
  const { t, tl, lang } = useT();
  const leads = useMemo(() => areaLeads(scores), [scores]);
  const best = Math.max(...tops.map((m) => m.index?.value ?? 0));
  const order = [...tops].sort((a, b) => (b.index?.value ?? 0) - (a.index?.value ?? 0));
  const days = (m: Model) => Math.floor((Date.parse(board.fetchedAt) - Date.parse(m.released)) / 86_400_000);
  return (
    <div className="appear grid gap-3 md:grid-cols-3 xl:grid-cols-1 xl:grid-rows-3">
      {order.map((m) => {
        const c = company(m.company);
        const own = leads.filter((l) => l.best.model.company === m.company);
        const gap = best - (m.index?.value ?? 0);
        return (
          <section key={m.id} style={{ "--tone": companyVar(m.company) } as CSSProperties} className="tone-card flex h-full flex-col gap-1.5 rounded-2xl border border-border bg-panel p-3">
            <h2 className="flex items-baseline justify-between gap-3 text-[13px] font-semibold">
              <span>{c.name}</span>
              <span className="text-xs font-normal text-muted">{days(m) < 31 ? t("bm.daysAgo", { n: days(m) }) : fmtDate(m.released, "D", lang)}</span>
            </h2>
            <p className="flex items-baseline justify-between gap-x-3 md:max-xl:flex-col">
              <span className="text-lg font-semibold">{m.name}</span>
              <span className="shrink-0 text-sm tabular-nums"><span className="font-semibold">{fmtNumber(m.index!.value, 1, lang)}</span>{gap > 0 && <span className="text-muted"> (−{fmtNumber(gap, 1, lang)})</span>}</span>
            </p>
            <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs tabular-nums text-muted">
              <span>{fmtPrices(m.price, lang)}</span>
              {m.speed && <span>{t("bm.perSecond", { n: Math.round(m.speed.tokens) })}</span>}
              <span>{t("bm.contextOf", { n: fmtTokens(m.context, lang) })}</span>
            </p>
            {/* A large screen has room for the whole profile here. */}
            <ul className="my-auto hidden grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-xs 3xl:grid">
              {SCORED.map((id) => {
                const score = scores[id].find((s) => s.model.id === m.id);
                return (
                  <li key={id} className="col-span-3 grid grid-cols-subgrid items-center">
                    <span className="text-muted">{tl(area(id).title)}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-panel-2"><span className="block h-full rounded-full" style={{ width: `${score?.value ?? 0}%`, background: companyVar(m.company) }} /></span>
                    <span className="text-right tabular-nums">{score ? fmtNumber(score.value, 0, lang).replace(/[.,]0$/, "") : "N/A"}</span>
                  </li>
                );
              })}
            </ul>
            <p className="copy mt-auto text-xs text-muted 3xl:mt-0">
              {own.length > 0
                ? <>{t("bm.aheadIn")}: {own.map((l, i) => <span key={l.area}>{i > 0 && ", "}<span className="text-text">{tl(area(l.area).title).toLowerCase()}</span>{l.even && <span title={t("bm.evenInfo")}> ≈</span>}</span>)}</>
                : t("bm.aheadNowhere")}
            </p>
          </section>
        );
      })}
    </div>
  );
}

/** The practical answer: a model for every kind of work, one tap from the reasons. */
function Tasks({ board }: { board: Board }) {
  const { t, tl } = useT();
  const list = useMemo(() => SCENARIOS.map((s) => ({ scenario: s, advice: advise(board, s) })), [board]);
  return (
    <Card className="appear">
      <CardHeader title={t("bm.whichModel")} info={t("bm.whichModelInfo")} right={<NavLink href="/benchmarks/choose" className="text-[13px] text-accent hover:underline">{t("bm.allReasons")} →</NavLink>} />
      <ul className="grid gap-x-4 p-1.5 pt-2 sm:grid-cols-2 sm:p-2 lg:grid-cols-4">
        {list.map(({ scenario, advice }) => (
          <li key={scenario.id}>
            <NavLink href={`/benchmarks/choose?for=${scenario.id}`} className="grid min-h-12 grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-1.5 rounded-xl px-1.5 py-1.5 transition-colors hover:bg-panel-2">
              <span aria-hidden className="text-center text-base">{scenario.emoji}</span>
              <span className="min-w-0">
                <span className="block text-xs leading-snug text-muted">{tl(scenario.title)}</span>
                {advice ? <ModelName model={advice.best.model} className="text-[13px] font-semibold" /> : "—"}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const MEASURED: SourceId[] = ["epoch", "vals", "tbench", "cognition", "arena", "browser-use", "openrouter", "models-dev"];

function Leaders({ board, scores, tops }: { board: Board; scores: AreaScores; tops: Model[] }) {
  const { t, tl, lang } = useT();
  const [mode, setMode] = useState<"flagship" | "best">("flagship");
  const rows = useMemo(() => {
    const models = mode === "flagship" ? tops : board.models.filter(available);
    return indicators(board, scores).map((i) => {
      const row = entries(i, models);
      return { i, row, lead: leader(i, row) };
    });
  }, [board, scores, tops, mode]);

  const text = (i: Indicator, e: Entry): string => {
    switch (i.id) {
      case "intelligence": return fmtNumber(e.value, 1, lang);
      case "context": return fmtTokens(e.value, lang);
      case "speed": return t("bm.perSecond", { n: fmtNumber(e.value, 0, lang).replace(/[.,]\d$/, "") });
      case "latency": return t("bm.seconds", { n: fmtShort(e.value, lang) });
      case "price": return `${fmtPrice(e.model.price!.input, lang)} / ${fmtPrice(e.model.price!.output, lang)}`;
      case "task": return fmtTimes(e.value, lang);
      default: return fmtNumber(e.value, 0, lang).replace(/[.,]0$/, "");
    }
  };
  const nameOf = (i: Indicator) => (SCORED.some((id) => id === i.id) ? tl(area(i.id as (typeof SCORED)[number]).title) : t(`bm.i.${i.id as Exclude<Indicator["id"], (typeof SCORED)[number]>}`));

  return (
    <Card className="appear flex min-w-0 flex-col">
      <CardHeader
        title={t("bm.leaders")}
        info={<><p>{t("bm.leadersInfo")}</p><p>{t("bm.scoreInfo")}</p></>}
        right={<Segmented label={t("bm.leaders")} value={mode} onChange={setMode} options={[{ id: "flagship", label: t("bm.flagships") }, { id: "best", label: t("bm.bestOfAll") }]} />}
      />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        <table className="w-full table-fixed text-[13px] max-sm:block">
          <thead className="text-xs max-sm:block">
            <tr className="max-sm:grid max-sm:grid-cols-3">
              <th scope="col" className="w-[30%] py-1.5 text-left font-medium text-muted max-sm:hidden">{t("bm.indicator")}</th>
              {COMPANIES.map((c) => (
                <th key={c.id} scope="col" className="px-2 py-1.5 text-left font-semibold sm:px-3">
                  <span className="inline-flex max-w-full items-center gap-1.5"><Dot company={c.id} /><span className="max-sm:text-[11px] max-sm:leading-tight sm:truncate">{mode === "flagship" ? tops.find((m) => m.company === c.id)?.short ?? c.brand : c.brand}</span></span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {rows.map(({ i, row, lead }) => {
              const values = [...row.values()].map((e) => e.value);
              const top = values.length > 1 ? (i.lower ? Math.min(...values) : Math.max(...values)) : null;
              return (
                <tr key={i.id} className="border-t border-border/60 max-sm:grid max-sm:grid-cols-3">
                  <th scope="row" className="py-2 pr-2 text-left font-medium max-sm:col-span-3 max-sm:pb-0 max-sm:pl-2 max-sm:text-xs max-sm:text-muted"><span title={i.id === "price" ? t("bm.i.priceInfo") : undefined}>{nameOf(i)}</span></th>
                  {COMPANIES.map((c) => {
                    const e = row.get(c.id);
                    const first = lead?.company === c.id;
                    const even = lead?.even.includes(c.id as CompanyId) || (first && lead!.even.length > 0);
                    return (
                      <td key={c.id} className="px-2 py-1.5 align-top sm:px-3">
                        {e ? (
                          <>
                            <span className={`flex items-baseline gap-1 whitespace-nowrap tabular-nums ${first || even ? "font-semibold" : "text-muted"}`}>
                              {e.thin ? <span title={t("bm.thinInfo")}>≈ {text(i, e)}</span> : text(i, e)}
                              {first && !even && <span className="text-[10px] text-up" title={t("bm.first")}>▲<span className="sr-only">{t("bm.first")}</span></span>}
                            </span>
                            {top != null && <span aria-hidden className="mt-1 block h-1 rounded-full bg-panel-2"><span className={`block h-full rounded-full ${e.thin ? "opacity-40" : ""}`} style={{ width: `${Math.min(100, Math.max(3, 100 * (i.lower ? top / e.value : e.value / top)))}%`, background: companyVar(c.id) }} /></span>}
                            {mode === "best" && <span className="mt-1 block truncate text-[11px] text-muted" title={e.model.name}>{e.model.short}</span>}
                          </>
                        ) : <span className="text-faint" title={t("bm.naInfo")}>N/A</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
        <Sources board={board} ids={MEASURED} className="mt-auto" />
      </div>
    </Card>
  );
}

function Shapes({ scores, tops }: { scores: AreaScores; tops: Model[] }) {
  const { t, tl } = useT();
  const axes = SCORED.map((id) => ({ id, label: tl(area(id).title) }));
  const of = (m: Model) => SCORED.map((id) => scores[id].find((s) => s.model.id === m.id) ?? null);
  const thin = tops.some((m) => of(m).some((s) => s && s.coverage < 0.5));
  return (
    <Card className="appear flex min-w-0 flex-col">
      <CardHeader title={t("bm.profile")} info={<><p>{t("bm.profileInfo")}</p><p>{t("bm.scoreInfo")}</p></>} />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">{tops.map((m) => <li key={m.id}><ModelName model={m} /></li>)}</ul>
        <div className="my-auto">
          <Radar
            label={t("bm.profile")}
            axes={axes}
            series={tops.map((m) => ({ id: m.id, name: m.name, color: companyVar(m.company), values: of(m).map((s) => s?.value ?? null), thin: of(m).map((s) => !!s && s.coverage < 0.5) }))}
            note={(id) => tops.map((m) => `${m.short}: ${t("bm.testsCount", { n: scores[id as (typeof SCORED)[number]].find((s) => s.model.id === m.id)?.tests.length ?? 0 })}`).join(" · ")}
          />
        </div>
        {thin && <p className="text-xs text-muted">○ {t("bm.thinInfo")}</p>}
        <NavLink href={`/benchmarks/compare?m=${tops.map((m) => m.id).join(",")}`} className="text-[13px] text-accent hover:underline">{t("bm.compareThem")} →</NavLink>
      </div>
    </Card>
  );
}
