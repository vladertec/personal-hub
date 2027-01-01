"use client";

import { X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Card, CardHeader, Segmented, Skeleton } from "@/components/ui";
import { fmtDate, fmtNumber, fmtShort } from "@/lib/format";
import { useT } from "@/lib/settings";
import { AREAS, area } from "../config/areas";
import { BENCHMARKS, type Benchmark } from "../config/benchmarks";
import { COMPANIES, companyVar } from "../config/companies";
import { COSTED } from "../config/scenarios";
import { areaScores, flagships, SCORED, SOLID } from "../domain/overview";
import { level, share, standings, taskCost, type Standing } from "../domain/rank";
import { available } from "../domain/recommend";
import type { Board, Model } from "../domain/types";
import { Dot, fmtPrice, fmtResult, fmtTimes, fmtTokens, Setting, Sources, WithBoard } from "./bits";
import { alike } from "./ModelTable";
import { Radar } from "./Radar";
import { useView } from "./useView";

const MOST = 4;

export function CompareSection() {
  return <WithBoard skeleton={<div className="space-y-3 sm:space-y-4"><Skeleton className="h-12 w-full rounded-2xl" /><Skeleton className="card-hero w-full rounded-2xl" /></div>}>{(board) => <Compare board={board} />}</WithBoard>;
}

/** A second model of one company gets a lighter shade of its colour, so the two lines stay apart. */
const shadeOf = (models: Model[], m: Model) => {
  const place = models.filter((x) => x.company === m.company).indexOf(m);
  return place === 0 ? companyVar(m.company) : `color-mix(in srgb, ${companyVar(m.company)} ${[100, 55, 30, 15][place]}%, var(--text))`;
};

function Compare({ board }: { board: Board }) {
  const { t } = useT();
  const { get, update } = useView();
  const asked = get("m");
  const models = useMemo(() => {
    const known = new Map(board.models.map((m) => [m.id, m]));
    const list = [...new Set((asked ?? "").split(","))].flatMap((id) => known.get(id) ?? []).slice(0, MOST);
    return list.length ? list : flagships(board.models);
  }, [board, asked]);
  const choose = (list: Model[]) => update({ m: list.map((m) => m.id).join(",") || null });
  const rest = board.models.filter((m) => !models.includes(m));
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {models.map((m) => (
          <span key={m.id} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-panel pl-3 text-[13px] font-medium" style={{ borderBottom: `2px solid ${shadeOf(models, m)}` }}>
            {m.name}
            <button type="button" disabled={models.length === 1} onClick={() => choose(models.filter((x) => x !== m))} aria-label={t("bm.remove", { model: m.name })} className="grid h-full w-9 place-items-center text-faint transition-colors hover:text-text disabled:opacity-30"><X size={14} aria-hidden /></button>
          </span>
        ))}
        {models.length < MOST && (
          <label>
            <span className="sr-only">{t("bm.addModel")}</span>
            <select value="" onChange={(e) => choose([...models, board.models.find((m) => m.id === e.target.value)!])} className="h-10 rounded-lg border border-dashed border-border bg-panel px-3 text-base text-accent sm:text-[13px]">
              <option value="" disabled>+ {t("bm.addModel")}</option>
              {COMPANIES.map((c) => <optgroup key={c.id} label={c.name}>{rest.filter((m) => m.company === c.id).map((m) => <option key={m.id} value={m.id}>{m.name}{m.current ? "" : ` (${m.released.slice(0, 4)})`}</option>)}</optgroup>)}
            </select>
          </label>
        )}
      </div>
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-[22rem_minmax(0,1fr)] 3xl:grid-cols-[36rem_minmax(0,1fr)]">
        <Shapes board={board} models={models} />
        <Facts board={board} models={models} />
      </div>
      <Shared board={board} models={models} />
    </>
  );
}

function Shapes({ board, models }: { board: Board; models: Model[] }) {
  const { t, tl } = useT();
  const scores = useMemo(() => areaScores(board, (m) => available(m) || models.includes(m)), [board, models]);
  const of = (m: Model) => SCORED.map((id) => scores[id].find((s) => s.model.id === m.id) ?? null);
  return (
    <Card className="appear flex min-w-0 flex-col">
      <CardHeader title={t("bm.profile")} info={<><p>{t("bm.profileInfo")}</p><p>{t("bm.scoreInfo")}</p></>} />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">{models.map((m) => <li key={m.id} className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded" style={{ background: shadeOf(models, m) }} />{m.name}</li>)}</ul>
        <div className="my-auto"><Radar
          label={t("bm.profile")}
          axes={SCORED.map((id) => ({ id, label: tl(area(id).title) }))}
          series={models.map((m) => ({ id: m.id, name: m.name, color: shadeOf(models, m), values: of(m).map((s) => s?.value ?? null), thin: of(m).map((s) => !!s && s.coverage < SOLID) }))}
        /></div>
        {models.some((m) => of(m).some((s) => s && s.coverage < SOLID)) && <p className="text-xs text-muted">○ {t("bm.thinInfo")}</p>}
      </div>
    </Card>
  );
}

interface FactRow {
  id: string;
  label: string;
  title?: string;
  of: (m: Model) => number | null | undefined;
  text: (v: number, m: Model) => ReactNode;
  lower?: boolean;
  /** Not a contest: a date or a list. */
  plain?: boolean;
}

function Facts({ board, models }: { board: Board; models: Model[] }) {
  const { t, lang } = useT();
  const costs = useMemo(() => taskCost(board, COSTED, (m) => available(m) || models.includes(m)), [board, models]);
  const rows: FactRow[] = [
    { id: "index", label: "Epoch Index", of: (m) => m.index?.value, text: (_, m) => <>{fmtNumber(m.index!.value, 1, lang)} <span className="text-xs font-normal text-muted">±{fmtNumber((m.index!.high - m.index!.low) / 2, 1, lang)}</span></> },
    { id: "aa", label: "AA Index", title: t("bm.c.aa.info"), of: (m) => m.aa?.intelligence, text: (v) => fmtShort(v, lang) },
    { id: "price", label: t("bm.priceInOut"), title: t("bm.i.price"), lower: true, of: (m) => m.price && (3 * m.price.input + m.price.output) / 4, text: (_, m) => `${fmtPrice(m.price!.input, lang)} / ${fmtPrice(m.price!.output, lang)}` },
    { id: "cached", label: t("bm.cachedInput"), lower: true, of: (m) => m.price?.cached, text: (v) => fmtPrice(v, lang) },
    { id: "task", label: t("bm.i.task"), title: t("bm.taskInfo"), lower: true, of: (m) => costs.get(m.id), text: (v) => fmtTimes(v, lang) },
    { id: "context", label: t("bm.i.context"), of: (m) => m.context, text: (v) => fmtTokens(v, lang) },
    { id: "out", label: t("bm.maxOutput"), of: (m) => m.maxOutput, text: (v) => fmtTokens(v, lang) },
    { id: "speed", label: t("bm.i.speed"), title: t("bm.speedInfo"), of: (m) => m.speed?.tokens, text: (v) => t("bm.perSecond", { n: Math.round(v) }) },
    { id: "first", label: t("bm.i.latency"), title: t("bm.speedInfo"), lower: true, of: (m) => m.speed?.first, text: (v) => t("bm.seconds", { n: fmtShort(v, lang) }) },
    { id: "inputs", label: t("bm.inputs"), plain: true, of: (m) => (m.inputs.length ? 1 : null), text: (_, m) => m.inputs.filter((i) => i !== "text").map((i) => (["image", "audio", "video", "pdf"].includes(i) ? t(`bm.input.${i as "image"}`) : i)).join(", ") || "—" },
    { id: "released", label: t("bm.c.released"), plain: true, of: () => 1, text: (_, m) => fmtDate(m.released, "D", lang) },
  ];
  return (
    <Card className="appear min-w-0">
      <div className="overflow-x-auto p-3 sm:px-4">
        <table className="w-full text-[13px]" style={{ minWidth: `${5.5 + models.length * 5}rem` }}>
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-panel py-1.5"><span className="sr-only">{t("bm.indicator")}</span></th>
              {models.map((m) => <th key={m.id} scope="col" className="px-1.5 py-1.5 text-left font-semibold leading-tight sm:px-3" title={m.name}><Dot company={m.company} className="mr-1.5" />{m.short}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const values = models.map((m) => alike(row.of(m)));
              const known = values.filter((v): v is number => v != null);
              const best = row.plain || known.length < 2 || new Set(known).size < 2 ? null : row.lower ? Math.min(...known) : Math.max(...known);
              if (!known.length) return null;
              return (
                <tr key={row.id} className="border-t border-border/60">
                  <th scope="row" title={row.title} className="sticky left-0 z-10 max-w-24 bg-panel py-2 pr-2 sm:pr-3 text-left text-xs font-medium text-muted sm:max-w-none sm:text-[13px]">{row.label}</th>
                  {models.map((m, i) => <td key={m.id} className={`px-1.5 py-2 tabular-nums sm:px-3 ${best != null && values[i] === best ? "font-semibold text-up" : ""}`}>{values[i] == null ? <span className="text-faint" title={t("bm.naInfo")}>N/A</span> : row.text(values[i]!, m)}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Sources board={board} ids={["epoch", "aa", "models-dev", "openrouter", "vals"]} className="px-3 pb-3 sm:px-4" />
    </Card>
  );
}

/** Test after test, only where at least two of the chosen models have a result. */
function Shared({ board, models }: { board: Board; models: Model[] }) {
  const { t, tl, lang } = useT();
  const [mode, setMode] = useState<"all" | "some">("all");
  const rows = useMemo(() => BENCHMARKS.flatMap((b): { b: Benchmark; list: Standing[] }[] => {
    const list = standings(board, b.id, (m) => models.includes(m));
    return list.length > 1 ? [{ b, list }] : [];
  }), [board, models]);
  if (models.length < 2) return null;
  const full = rows.filter((r) => r.list.length === models.length);
  const shown = mode === "all" && full.length ? full : rows;
  const wins = new Map(models.map((m) => [m.id, 0]));
  let even = 0;
  for (const { list } of shown) {
    if (level(list[0], list[1])) even++;
    else wins.set(list[0].model, wins.get(list[0].model)! + 1);
  }
  return (
    <Card className="appear">
      <CardHeader title={t("bm.shared")} info={<><p>{t("bm.sharedInfo")}</p><p>{t("bm.sharedInfo2")}</p></>} right={<Segmented label={t("bm.shared")} value={shown === full ? "all" : "some"} onChange={setMode} options={[{ id: "all", label: t("bm.takenByAll", { n: full.length }), disabled: !full.length }, { id: "some", label: t("bm.takenBySome", { n: rows.length }) }]} />} />
      <div className="space-y-3 p-3 sm:px-4">
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
          {[...models].sort((a, b) => wins.get(b.id)! - wins.get(a.id)!).map((m) => <span key={m.id} className="inline-flex items-center gap-1.5"><Dot company={m.company} />{m.short} <span className="font-semibold tabular-nums">{wins.get(m.id)}</span></span>)}
          <span className="text-muted">{t("bm.evenCount")} <span className="font-semibold tabular-nums">{even}</span></span>
        </p>
        <ul className="grid gap-x-8 lg:grid-cols-2">
          {AREAS.flatMap((a) => shown.filter(({ b }) => b.areas[0] === a.id)).map(({ b, list }) => {
            const top = list[0].value;
            return (
              <li key={b.id} className="border-t border-border/60 py-2">
                <p className="flex items-baseline justify-between gap-3 text-[13px]" title={tl(b.what)}><a href={b.url} target="_blank" rel="noreferrer" className="truncate font-medium hover:underline">{b.name}</a><span className="shrink-0 text-xs text-muted">{tl(area(b.areas[0]).title)}</span></p>
                <ul data-chart className="mt-1">
                  {list.map((r, i) => (
                    <li key={r.model} className="grid grid-cols-[minmax(0,8.75rem)_minmax(0,1fr)_4.75rem] items-center gap-x-2.5 sm:grid-cols-[minmax(0,10.5rem)_minmax(0,1fr)_5.5rem] py-0.5 text-[13px]">
                      <span className="min-w-0"><span className="block truncate text-xs">{r.who.name}</span><Setting effort={r.effort} harness={r.harness} /></span>
                      <span aria-hidden className="h-2.5"><span className="block h-full rounded-r" style={{ width: `${Math.max(1, share(b, r.value, top) ?? (100 * r.value) / top)}%`, background: shadeOf(models, r.who) }} /></span>
                      <span className="text-right tabular-nums"><span className={i === 0 ? "font-semibold" : ""}>{fmtResult(b.unit, r.value, lang, t)}</span>{i > 0 && level(list[0], r) && <span className="text-xs text-muted"> ≈</span>}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
        <Sources board={board} ids={shown.map(({ b }) => b.source)} />
      </div>
    </Card>
  );
}
