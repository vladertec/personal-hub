"use client";

import { type ReactNode } from "react";
import { DataGate } from "@/components/DataGate";
import { Segmented, Skeleton } from "@/components/ui";
import { fmtCompact, fmtDate, fmtNumber, fmtShort } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { useT } from "@/lib/settings";
import type { Lang } from "@/lib/types";
import type { Benchmark, Unit } from "../config/benchmarks";
import { COMPANIES, companyVar, type CompanyId } from "../config/companies";
import { source, type SourceId } from "../config/sources";
import type { Board, Effort, Model, Price } from "../domain/types";
import { GENERATIONS, SPANS, toggled, useView, type Generation, type Span } from "./useView";

export const useBoard = () => useApi<Board>("/api/benchmarks/board");

export function WithBoard({ skeleton, children }: { skeleton?: ReactNode; children: (board: Board) => ReactNode }) {
  const state = useBoard();
  return <DataGate state={state} skeleton={skeleton ?? <Skeleton className="card-hero w-full rounded-2xl" />}>{children}</DataGate>;
}

type T = ReturnType<typeof useT>["t"];

/** The length of a task: 38 min, 4.8 h. */
const fmtMinutes = (v: number, lang: Lang, t: T) => (v < 100 ? t("bm.minutes", { n: fmtShort(Math.round(v), lang) }) : t("bm.hours", { n: fmtShort(v / 60, lang) }));

export function fmtResult(unit: Unit, v: number, lang: Lang, t: T): string {
  switch (unit) {
    case "pct":
      return `${fmtNumber(v, 1, lang)}%`;
    case "elo":
      return fmtNumber(v, 0, lang).replace(/[.,]\d$/, "");
    case "minutes":
      return fmtMinutes(v, lang, t);
    case "usd":
      return `$${fmtNumber(v, 0, lang).replace(/[.,]\d$/, "")}`;
    default:
      return fmtNumber(v, 1, lang);
  }
}

/** A distance between two results, in the units of the test. */
export function fmtGap(unit: Unit, v: number, lang: Lang, t: T): string {
  return unit === "pct" ? t("bm.pp", { n: fmtNumber(v, 1, lang) }) : fmtResult(unit, v, lang, t);
}

/** Prices run from a cent to forty dollars: whole dollars stay whole, cents keep their digits. */
export const fmtPrice = (v: number | null | undefined, lang: Lang) => (v == null ? "—" : `$${new Intl.NumberFormat(lang === "en" ? "en-GB" : lang === "uk" ? "uk-UA" : "ru-RU", { maximumFractionDigits: v < 0.1 ? 3 : 2, minimumFractionDigits: Number.isInteger(v) || v < 0.1 ? 0 : 2 }).format(v)}`);
export const fmtPrices = (p: Price | null, lang: Lang) => (p ? `${fmtPrice(p.input, lang)} / ${fmtPrice(p.output, lang)}` : "—");
export const fmtTokens = (v: number | null, lang: Lang) => (v == null ? "—" : fmtCompact(Number(v.toPrecision(3)), lang));
export const fmtTimes = (v: number | null | undefined, lang: Lang) => (v == null ? "—" : `×${fmtShort(Number(v.toPrecision(v < 10 ? 2 : 3)), lang)}`);

export const Dot = ({ company, className = "" }: { company: CompanyId; className?: string }) => <span aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${className}`} style={{ background: companyVar(company) }} />;

/** Colour of the company and the name of the model. */
export function ModelName({ model, className = "" }: { model: Model; className?: string }) {
  const { t } = useT();
  return (
    <span className={`inline-flex min-w-0 max-w-full items-center gap-1.5 ${className}`}>
      <Dot company={model.company} />
      <span className="truncate" title={model.name}>{model.name}</span>
      {model.access === "limited" && <span className="shrink-0 text-[11px] font-normal text-muted" title={t("bm.limitedInfo")}>🔒<span className="sr-only">{t("bm.limited")}</span></span>}
    </span>
  );
}

/** How the result was reached: effort and program. */
export function Setting({ effort, harness, className = "" }: { effort?: Effort; harness?: string; className?: string }) {
  const { t } = useT();
  const parts = [effort && t("bm.effort", { level: effort }), harness].filter(Boolean) as string[];
  if (!parts.length) return null;
  return <span className={`block truncate text-[11px] leading-tight text-muted ${className}`} title={parts.join(" · ")}>{parts.join(" · ")}</span>;
}

/** Colour legend and filter in one. */
export function CompanyFilter() {
  const { t } = useT();
  const { companies, update } = useView();
  return (
    <div role="group" aria-label={t("bm.companies")} className="inline-flex shrink-0 gap-0.5 rounded-lg border border-border bg-panel p-0.5">
      {COMPANIES.map((c) => {
        const on = companies.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            title={`${c.name} ${c.brand}`}
            onClick={() => update({ by: toggled(companies, c.id) })}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 pointer-coarse:min-h-9 ${on ? "text-text hover:bg-panel-2" : "text-faint line-through decoration-1 hover:bg-panel-2/60"}`}
          >
            <Dot company={c.id} className={on ? "" : "opacity-30"} />
            {c.brand}
          </button>
        );
      })}
    </div>
  );
}

export function GenerationFilter({ value }: { value: Generation }) {
  const { t } = useT();
  const { update } = useView();
  return <Segmented label={t("bm.generation")} value={value} onChange={(next: Generation) => update({ gen: next })} options={GENERATIONS.map((id) => ({ id, label: t(`bm.gen.${id}`) }))} />;
}

export function SpanFilter({ value }: { value: Span }) {
  const { t } = useT();
  const { update } = useView();
  return <Segmented label={t("period")} value={value} onChange={(next: Span) => update({ since: next })} options={(Object.keys(SPANS) as Span[]).map((id) => ({ id, label: t(`bm.span.${id}`) }))} />;
}

/** Who published the figures and how fresh they are. */
export function Sources({ board, ids, className = "" }: { board: Board; ids: SourceId[]; className?: string }) {
  const { t, lang } = useT();
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted ${className}`}>
      {[...new Set(ids)].map((id) => {
        const state = board.sources.find((s) => s.id === id);
        const day = state?.updated ?? state?.fetchedAt?.slice(0, 10);
        return (
          <li key={id} className="flex flex-wrap items-center gap-x-2">
            <a href={source(id).url} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center text-accent hover:underline">{source(id).name}</a>
            {day && <span title={state?.fetchedAt ? t("bm.readAt", { date: fmtDate(state.fetchedAt.slice(0, 10), "D", lang) }) : undefined}>{fmtDate(day.slice(0, 10), "D", lang)}</span>}
            {state?.stale && <span className="text-warn">{t("bm.oldCopy")}</span>}
            {state && !state.fetchedAt && <span className="text-warn">{t("bm.noAnswer")}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** Harness, in words: did the program around the model differ? */
export const harnessKey = (b: Benchmark) => `bm.harness.${b.harness}`;
