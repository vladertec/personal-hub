"use client";

import { useCallback, useMemo, useState } from "react";
import { Card, CardHeader, Segmented } from "@/components/ui";
import { fmtNumber, fmtShort } from "@/lib/format";
import { useT } from "@/lib/settings";
import { benchmark } from "../config/benchmarks";
import { companyVar, type CompanyId } from "../config/companies";
import { COSTED } from "../config/scenarios";
import { HABITS, monthly, type Habit, type Usage } from "../domain/cost";
import { group, modelMap, taskCost } from "../domain/rank";
import { available } from "../domain/recommend";
import { EFFORTS, type Board, type Model } from "../domain/types";
import { Dot, fmtPrice, fmtResult, fmtTimes, Sources } from "./bits";
import { Plot, type Axis, type Mark, type Path } from "./Plot";
import { PriceChart } from "./PriceChart";
import { Ranking, type Row } from "./Ranking";

export function Efficiency({ board, keep, companies }: { board: Board; keep: (m: Model) => boolean; companies: CompanyId[] }) {
  const { t } = useT();
  return (
    <>
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-2">
        <Card className="appear flex min-w-0 flex-col">
          <CardHeader title={t("bm.valueMap")} info={<><p>{t("bm.valueMapInfo")}</p><p>{t("bm.blendedInfo")}</p></>} />
          <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
            <PriceChart hero board={board} keep={keep} />
            <Sources board={board} ids={["epoch", "models-dev"]} className="mt-auto" />
          </div>
        </Card>
        <Effort board={board} companies={companies} />
      </div>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        <TaskCost board={board} companies={companies} />
        <Speed board={board} keep={keep} kind="tokens" />
        <Speed board={board} keep={keep} kind="first" />
      </div>
      <Calculator board={board} companies={companies} />
    </>
  );
}

/** What another level of effort adds and what it costs. */
function Effort({ board, companies }: { board: Board; companies: CompanyId[] }) {
  const { t, tl, lang } = useT();
  const tests = useMemo(() => {
    const current = new Set(board.models.filter((m) => m.current).map((m) => m.id));
    const curves = (id: string) => [...group((board.results[id] ?? []).filter((r) => r.effort && r.cost && current.has(r.model)), (r) => r.model).values()].filter((runs) => runs.length > 2).length;
    return COSTED.filter((id) => curves(id) > 1).sort((a, b) => curves(b) - curves(a)).slice(0, 4);
  }, [board]);
  const [picked, setPicked] = useState(tests[0]);
  const test = benchmark(picked)!;
  const { marks, paths, x, y } = useMemo(() => {
    const models = modelMap(board.models);
    const curves = [...group((board.results[picked] ?? []).filter((r) => r.effort && r.cost), (r) => r.model)]
      .flatMap(([id, runs]) => {
        const m = models.get(id);
        return m?.current && companies.includes(m.company) && runs.length > 1 ? [{ m, runs: [...runs].sort((a, b) => EFFORTS.indexOf(a.effort!) - EFFORTS.indexOf(b.effort!)) }] : [];
      });
    const paths: Path[] = curves.map(({ m, runs }) => ({ id: m.id, color: companyVar(m.company), points: runs.map((r) => ({ x: r.cost!, y: r.value })) }));
    const marks: Mark[] = curves.flatMap(({ m, runs }) => {
      const best = runs.reduce((a, b) => (b.value > a.value ? b : a));
      return runs.map((r) => ({
        id: `${m.id}-${r.effort}`, x: r.cost!, y: r.value, color: companyVar(m.company), size: r === best ? 5.5 : 4, label: r === best ? m.short : undefined,
        tip: (
          <>
            <p className="flex items-center gap-1.5 font-semibold"><Dot company={m.company} />{m.name}</p>
            <p>{t("bm.effort", { level: r.effort! })}: <span className="font-semibold tabular-nums">{fmtResult(test.unit, r.value, lang, t)}</span></p>
            <p className="text-muted">{t("bm.perTask", { n: fmtPrice(Number(r.cost!.toFixed(2)), lang) })}</p>
          </>
        ),
      }));
    }).sort((a, b) => Number(!!b.label) - Number(!!a.label) || b.y - a.y);
    const [costs, values] = [marks.map((m) => m.x), marks.map((m) => m.y)];
    const x: Axis = { kind: "log", domain: [Math.min(...costs) / 1.3, Math.max(...costs) * 1.5], format: (v) => fmtPrice(v, lang), name: t("bm.costPerTask") };
    const room = (Math.max(...values) - Math.min(...values)) * 0.08;
    const y: Axis = { kind: "linear", domain: [Math.min(...values) - room, Math.max(...values) + room], format: (v) => (test.unit === "pct" ? `${v}%` : String(v)), name: test.name };
    return { marks, paths, x, y };
  }, [board, companies, picked, test, lang, t]);
  return (
    <Card className="appear flex min-w-0 flex-col">
      <CardHeader title={t("bm.effortTitle")} info={<><p>{t("bm.effortInfo")}</p><p>{tl(test.what)}</p></>} right={<Segmented size="sm" label={t("bm.effortTitle")} value={picked} onChange={setPicked} options={tests.map((id) => ({ id, label: benchmark(id)!.name }))} />} />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        {marks.length > 0 ? <Plot hero label={t("bm.effortTitle")} marks={marks} paths={paths} x={x} y={y} /> : <p className="text-[13px] text-muted">{t("bm.naInfo")}</p>}
        <Sources board={board} ids={[test.source]} className="mt-auto" />
      </div>
    </Card>
  );
}

function TaskCost({ board, companies }: { board: Board; companies: CompanyId[] }) {
  const { t, lang } = useT();
  const models = modelMap(board.models);
  const rows: Row[] = [...taskCost(board, COSTED, available)].map(([id, value]) => ({ id, model: models.get(id)!, value, text: fmtTimes(value, lang) })).filter((r) => companies.includes(r.model.company)).sort((a, b) => a.value - b.value);
  return (
    <Card className="appear">
      <CardHeader title={t("bm.i.task")} info={t("bm.taskInfo")} />
      <div className="space-y-3 p-3 sm:px-4"><Ranking unit="speed" label={t("bm.i.task")} rows={rows} /><Sources board={board} ids={["tbench", "vals", "cognition", "epoch", "arena"]} /></div>
    </Card>
  );
}

function Speed({ board, keep, kind }: { board: Board; keep: (m: Model) => boolean; kind: "tokens" | "first" }) {
  const { t, lang } = useT();
  const rows: Row[] = board.models.flatMap((m): Row[] => {
    const value = m.speed?.[kind];
    return value != null && keep(m) ? [{ id: m.id, model: m, value, text: kind === "tokens" ? fmtNumber(value, 0, lang).replace(/[.,]\d$/, "") : t("bm.seconds", { n: fmtShort(value, lang) }) }] : [];
  }).sort((a, b) => (kind === "tokens" ? b.value - a.value : a.value - b.value));
  const title = t(kind === "tokens" ? "bm.speedTitle" : "bm.i.latency");
  return (
    <Card className="appear">
      <CardHeader title={title} info={t("bm.speedInfo")} />
      <div className="space-y-3 p-3 sm:px-4"><Ranking unit="speed" label={title} rows={rows} /><Sources board={board} ids={[...new Set(board.models.flatMap((m) => m.speed?.source ?? []))]} /></div>
    </Card>
  );
}

const FIELDS = [
  { id: "requests", max: 1_000_000, step: 10 },
  { id: "input", max: 2_000_000, step: 1000 },
  { id: "output", max: 500_000, step: 100 },
  { id: "cached", max: 100, step: 5 },
] as const;

/** The price list turned into a monthly bill. */
function Calculator({ board, companies }: { board: Board; companies: CompanyId[] }) {
  const { t, lang } = useT();
  const [use, setUse] = useState<Usage>(HABITS.agent);
  const habit = (Object.keys(HABITS) as Habit[]).find((h) => HABITS[h] === use);
  const set = useCallback((id: keyof Usage, text: string, max: number) => {
    const value = Math.min(max, Math.max(0, Number(text) || 0));
    setUse((was) => ({ ...was, [id]: id === "cached" ? value / 100 : value }));
  }, []);
  const rows: Row[] = board.models
    .filter((m) => m.price && available(m) && companies.includes(m.company) && (m.context ?? Infinity) >= use.input)
    .map((m) => ({ id: m.id, model: m, value: monthly(m.price!, use) }))
    .sort((a, b) => a.value - b.value)
    .map((r) => ({ ...r, text: fmtPrice(r.value >= 10 ? Math.round(r.value) : Number(r.value.toFixed(2)), lang) }));
  return (
    <Card className="appear">
      <CardHeader title={t("bm.bill")} info={t("bm.billInfo")} right={<Segmented label={t("bm.bill")} value={habit ?? ""} onChange={(h: string) => setUse(HABITS[h as Habit])} options={(Object.keys(HABITS) as Habit[]).map((id) => ({ id, label: t(`bm.habit.${id}`) }))} />} />
      <div className="grid gap-x-8 gap-y-4 p-3 sm:px-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="grid grid-cols-2 content-start gap-3 lg:grid-cols-1">
          {FIELDS.map((f) => (
            <label key={f.id} className="block text-xs text-muted">
              {t(`bm.use.${f.id}`)}
              <input type="number" inputMode="numeric" min={0} max={f.max} step={f.step} value={f.id === "cached" ? Math.round(use.cached * 100) : use[f.id]} onChange={(e) => set(f.id, e.target.value, f.max)} className="mt-1 block h-10 w-full rounded-lg border border-border bg-panel-2 px-3 text-base tabular-nums text-text sm:text-sm" />
            </label>
          ))}
        </div>
        <div className="space-y-3"><Ranking unit="speed" label={t("bm.bill")} rows={rows} /><Sources board={board} ids={["models-dev", "openrouter"]} /></div>
      </div>
    </Card>
  );
}
