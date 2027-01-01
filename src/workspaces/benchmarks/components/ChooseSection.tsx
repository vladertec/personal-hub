"use client";

import { useMemo } from "react";
import { InfoTip } from "@/components/InfoTip";
import { LazyMount } from "@/components/LazyMount";
import { NavLink } from "@/components/NavLink";
import { Button, Card, CardHeader, Pill, Skeleton } from "@/components/ui";
import { fmtNumber } from "@/lib/format";
import { useT } from "@/lib/settings";
import { usePersistentState } from "@/lib/usePersistentState";
import { area } from "../config/areas";
import { benchmark } from "../config/benchmarks";
import { companyVar } from "../config/companies";
import { SCENARIOS } from "../config/scenarios";
import { mixed, PLAIN, WISHES, type Mix } from "../domain/mix";
import { areaScores } from "../domain/overview";
import { advise, type Advice, type Choice, type Evidence } from "../domain/recommend";
import type { Board, Model } from "../domain/types";
import { fmtPrices, fmtResult, fmtTimes, fmtTokens, ModelName, Sources, WithBoard } from "./bits";
import { Ranking } from "./Ranking";
import { useView } from "./useView";

const GRID = "grid items-start gap-3 sm:gap-4 xl:grid-cols-[19rem_minmax(0,1fr)] 3xl:grid-cols-[25rem_minmax(0,1fr)]";

export function ChooseSection() {
  return <WithBoard skeleton={<div className={GRID}><Skeleton className="h-96 w-full rounded-2xl max-xl:h-12" /><Skeleton className="card-hero w-full rounded-2xl" /></div>}>{(board) => <Choose board={board} />}</WithBoard>;
}

function Choose({ board }: { board: Board }) {
  const { t, tl } = useT();
  const { get, update } = useView();
  const list = useMemo(() => SCENARIOS.map((scenario) => ({ scenario, advice: advise(board, scenario) })), [board]);
  const picked = list.find((x) => x.scenario.id === get("for")) ?? list[0];
  const pick = (id: string) => update({ for: id });
  return (
    <>
      <div className={GRID}>
        <Card className="appear max-xl:hidden">
          <ul className="p-1.5">
            {list.map(({ scenario, advice }) => (
              <li key={scenario.id}>
                <button type="button" aria-pressed={scenario === picked.scenario} onClick={() => pick(scenario.id)} className={`grid w-full grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-1.5 rounded-xl px-1.5 py-2 text-left transition-colors hover:bg-panel-2 ${scenario === picked.scenario ? "bg-panel-2" : ""}`}>
                  <span aria-hidden className="text-center text-base">{scenario.emoji}</span>
                  <span className="min-w-0"><span className="block text-[13px] font-medium leading-snug">{tl(scenario.title)}</span>{advice && <ModelName model={advice.best.model} className="text-xs text-muted" />}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <label className="xl:hidden">
          <span className="sr-only">{t("bm.whichModel")}</span>
          <select value={picked.scenario.id} onChange={(e) => pick(e.target.value)} className="h-11 w-full rounded-xl border border-border bg-panel px-3 text-base font-semibold sm:text-sm">
            {list.map(({ scenario }) => <option key={scenario.id} value={scenario.id}>{scenario.emoji} {tl(scenario.title)}</option>)}
          </select>
        </label>
        {picked.advice && <Answer key={picked.scenario.id} board={board} advice={picked.advice} />}
      </div>
      <LazyMount minHeight={460}><OwnMix board={board} /></LazyMount>
    </>
  );
}

function Answer({ board, advice }: { board: Board; advice: Advice }) {
  const { t, tl, lang } = useT();
  const { scenario, best, value, other, equals, unproven, lead } = advice;
  const evidence = best.evidence;
  const strong = evidence.filter((e) => e.place <= 2 || e.tied || (e.share ?? 0) >= 95);
  const weak = evidence.filter((e) => !strong.includes(e));
  return (
    <Card className="appear min-w-0">
      <div className="space-y-4 p-3 sm:p-4">
        <div>
          <h2 className="text-[15px] font-semibold sm:text-base">{tl(scenario.title)}</h2>
          <p className="copy text-[13px] text-muted">{tl(scenario.needs)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ModelName model={best.model} className="text-xl font-semibold sm:text-2xl" />
          <Pill>{t(`bm.confidence.${advice.confidence}`)}</Pill>
          <Profile choice={best} />
        </div>
        <p className="copy max-w-3xl text-[13px]">
          {scenario.goal === "value" && value
            ? t("bm.whyValue", { model: best.model.name, top: value.model.name, gap: fmtNumber(value.score - best.score, 0, lang).replace(/[.,]0$/, ""), times: fmtNumber((value.cost ?? 1) / (best.cost ?? 1), 1, lang) })
            : equals.length
              ? t("bm.whyEqual", { names: equals.map((m) => m.name).join(", ") })
              : t("bm.whyBest", { gap: fmtNumber(lead, 0, lang).replace(/[.,]0$/, ""), strong: strong.length, of: evidence.length })}
        </p>

        <div className="grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <section>
            <h3 className="mb-1 flex items-center gap-1 text-[13px] font-semibold">{t("bm.evidence")}<InfoTip><p>{t("bm.evidenceInfo")}</p></InfoTip></h3>
            <ul data-chart>{evidence.map((e) => <EvidenceRow key={e.benchmark} e={e} model={best.model} />)}</ul>
          </section>
          <div className="space-y-4">
            <section>
              <h3 className="mb-1.5 text-[13px] font-semibold">{t("bm.limits")}</h3>
              <ul className="copy list-disc space-y-1 pl-4 text-[13px] marker:text-faint">
                {weak.slice(0, 2).map((e) => <li key={e.benchmark}>{t("bm.weakIn", { test: benchmark(e.benchmark)!.name, place: e.place, of: e.of })}</li>)}
                {best.cost != null && best.cost > 5 && <li>{t("bm.dear", { n: fmtTimes(best.cost, lang) })}</li>}
                {best.missing.length > 0 && <li>{t("bm.untested", { tests: best.missing.map((id) => benchmark(id)!.name).join(", ") })}</li>}
                {scenario.caveat && <li>{tl(scenario.caveat)}</li>}
                {unproven && <li>{t("bm.unproven", { model: unproven.model.name, n: unproven.tests })}</li>}
              </ul>
            </section>
            {best.tip && (
              <section className="rounded-xl border border-border bg-panel-2/50 p-3">
                <h3 className="text-[13px] font-semibold">💡 {t("bm.tip", { level: best.tip.effort })}</h3>
                <p className="copy text-xs text-muted">{t("bm.tipWhy", { test: benchmark(best.tip.benchmark)!.name, value: fmtResult(benchmark(best.tip.benchmark)!.unit, best.tip.value, lang, t), best: fmtResult(benchmark(best.tip.benchmark)!.unit, best.tip.best, lang, t), times: fmtNumber(best.tip.saving, 1, lang) })}</p>
              </section>
            )}
          </div>
        </div>

        {(value || other) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {value && <Option title={t(scenario.goal === "value" ? "bm.strongestHere" : "bm.cheaperHere")} choice={value} best={best} />}
            {other && <Option title={t("bm.otherCompany")} choice={other} best={best} />}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <Sources board={board} ids={evidence.map((e) => benchmark(e.benchmark)!.source)} />
          <NavLink href={`/benchmarks/compare?m=${[best, value, other].flatMap((c) => c?.model.id ?? []).join(",")}`} className="text-[13px] text-accent hover:underline">{t("bm.compareThem")} →</NavLink>
        </div>
      </div>
    </Card>
  );
}

/** Price, real cost and context in one line. */
function Profile({ choice }: { choice: Choice }) {
  const { t, lang } = useT();
  return (
    <span className="flex flex-wrap gap-x-4 text-xs tabular-nums text-muted">
      <span title={t("bm.i.price")}>{fmtPrices(choice.model.price, lang)}</span>
      {choice.cost != null && <span title={t("bm.taskInfo")}>{t("bm.taskShort", { n: fmtTimes(choice.cost, lang) })}</span>}
      <span>{t("bm.contextOf", { n: fmtTokens(choice.model.context, lang) })}</span>
    </span>
  );
}

function EvidenceRow({ e, model }: { e: Evidence; model: Model }) {
  const { t, tl, lang } = useT();
  const test = benchmark(e.benchmark)!;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 border-t border-border/60 py-1.5 text-[13px]">
      <NavLink href={`/benchmarks/tests?dir=${test.areas[0]}&test=${test.id}`} title={tl(test.what)} className="truncate font-medium hover:underline">{test.name}</NavLink>
      <span className="tabular-nums"><span className="font-semibold">{fmtResult(test.unit, e.value, lang, t)}</span> <span className="text-xs text-muted">{e.place > 1 && e.tied ? t("bm.equalFirst") : t("bm.placeOf", { place: e.place, of: e.of })}</span></span>
      <span aria-hidden className="col-span-2 mt-1 h-1 rounded-full bg-panel-2"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, e.share ?? 0)}%`, background: companyVar(model.company) }} /></span>
    </li>
  );
}

function Option({ title, choice, best }: { title: string; choice: Choice; best: Choice }) {
  const { t, lang } = useT();
  const gap = choice.score - best.score;
  const times = choice.cost && best.cost ? choice.cost / best.cost : null;
  return (
    <section className="rounded-xl border border-border p-3">
      <h3 className="text-xs text-muted">{title}</h3>
      <ModelName model={choice.model} className="text-[15px] font-semibold" />
      <p className="mt-0.5 text-xs text-muted">
        {t(gap >= 0 ? "bm.strongerBy" : "bm.weakerBy", { n: fmtNumber(Math.abs(gap), 0, lang).replace(/[.,]0$/, "") })}
        {times != null && Math.abs(times - 1) > 0.1 && `, ${times < 1 ? t("bm.cheaperBy", { n: fmtNumber(1 / times, 1, lang) }) : t("bm.dearerBy", { n: fmtNumber(times, 1, lang) })}`}
      </p>
      {choice.evidence[0] && <p className="mt-0.5 truncate text-xs text-muted">{t("bm.bestIn", { test: benchmark(choice.evidence[0].benchmark)!.name, place: choice.evidence[0].place, of: choice.evidence[0].of })}</p>}
    </section>
  );
}

/** The reader's own weights instead of ready-made scenarios. */
function OwnMix({ board }: { board: Board }) {
  const { t, tl, lang } = useT();
  const [mix, setMix] = usePersistentState<Mix>("ph.benchmarks.mix", PLAIN);
  const scores = useMemo(() => areaScores(board), [board]);
  const rows = useMemo(() => mixed(board, scores, { ...PLAIN, ...mix }), [board, scores, mix]);
  return (
    <Card className="appear">
      <CardHeader title={t("bm.mix")} info={<><p>{t("bm.mixInfo")}</p><p>{t("bm.scoreInfo")}</p></>} right={<Button onClick={() => setMix(PLAIN)} disabled={WISHES.every((w) => mix[w] === PLAIN[w])}>{t("bm.mixReset")}</Button>} />
      <div className="grid gap-x-10 gap-y-4 p-3 sm:px-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="grid content-start gap-x-6 sm:grid-cols-2 lg:grid-cols-1">
          {WISHES.map((w) => (
            <label key={w} className="grid min-h-10 grid-cols-[6.5rem_minmax(0,1fr)_1rem] items-center gap-3 text-[13px]">
              <span>{w === "cheap" || w === "fast" ? t(`bm.wish.${w}`) : tl(area(w).title)}</span>
              <input type="range" min={0} max={3} step={1} value={mix[w] ?? 0} onChange={(e) => setMix((was) => ({ ...was, [w]: Number(e.target.value) }))} className="h-9 w-full accent-[var(--tone)]" />
              <span className="text-right tabular-nums text-muted">{mix[w] ?? 0}</span>
            </label>
          ))}
        </div>
        {rows.length > 0 ? <Ranking unit="speed" label={t("bm.mix")} rows={rows.map((r) => ({ id: r.model.id, model: r.model, value: r.value, text: `${r.coverage < 0.8 ? "≈ " : ""}${fmtNumber(r.value, 0, lang).replace(/[.,]0$/, "")}` }))} /> : <p className="text-[13px] text-muted">{t("bm.mixEmpty")}</p>}
      </div>
    </Card>
  );
}
