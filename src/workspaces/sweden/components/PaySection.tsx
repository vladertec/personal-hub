"use client";

import { useState } from "react";
import { DataGate } from "@/components/DataGate";
import { Card, CardHeader, Change, Skeleton } from "@/components/ui";
import { fmtPct, fmtWhole } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { useT } from "@/lib/settings";
import { roleById } from "../config/ads";
import { monthlyTax } from "../domain/tax";
import type { PayResponse, PayRow, TaxResponse } from "../domain/types";
import { kr, Source } from "./bits";

export function PaySection() {
  const pay = useApi<PayResponse>("/api/sweden/pay");
  const tax = useApi<TaxResponse>("/api/sweden/tax");
  return (
    <div className="grid gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_21rem] 3xl:grid-cols-[minmax(0,1fr)_25rem]">
      <DataGate state={pay} skeleton={<Skeleton className="h-[65rem] w-full rounded-2xl sm:h-[35rem]" />}>{(data) => <Ranges data={data} />}</DataGate>
      <DataGate state={tax} skeleton={<Skeleton className="h-[17rem] w-full rounded-2xl" />}>{(data) => <TakeHome data={data} start={pay.data?.rows[0]?.median} />}</DataGate>
    </div>
  );
}

const STEP = 10_000;

/** One line per profession on one scale: the span most people earn in, and its middle. */
function Ranges({ data }: { data: PayResponse }) {
  const { t, tl, lang } = useT();
  const rows = [...data.rows].sort((a, b) => b.median - a.median);
  const from = Math.floor(Math.min(...rows.map((r) => r.p10 ?? r.p25 ?? r.median)) / STEP) * STEP;
  const to = Math.ceil(Math.max(...rows.map((r) => r.p90 ?? r.p75 ?? r.median)) / STEP) * STEP;
  const at = (value: number) => ((value - from) / (to - from)) * 100;
  const ticks = Array.from({ length: (to - from) / STEP + 1 }, (_, i) => from + i * STEP);
  const grid = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[11.5rem_minmax(0,1fr)_5.5rem_7rem]";
  return (
    <Card className="appear">
      <CardHeader title={t("se.pay", { year: data.year })} info={t("se.payInfo")} />
      <div className="p-3 sm:px-4">
        <div className={`${grid} pb-2 text-xs text-muted`}>
          <span className="flex flex-wrap gap-x-4 gap-y-1 max-sm:col-span-2 sm:col-span-2">
            <Key className="h-2 w-6 rounded-full bg-[color-mix(in_srgb,var(--tone)_30%,var(--panel-2))]">{t("se.span80")}</Key>
            <Key className="h-2.5 w-6 rounded-full bg-[var(--tone)]">{t("se.span50")}</Key>
            <Key className="h-3.5 w-[3px] rounded-full bg-text">{t("se.medianShort")}</Key>
          </span>
          <span className="text-right max-sm:hidden">{t("se.medianShort")}</span>
          <span className="text-right max-sm:hidden">{t("se.stockholmMean")}</span>
        </div>
        <ul data-chart>
          {rows.map((r) => (
            <li key={r.id} className={`${grid} border-t border-border/60 py-2.5 text-[13px]`}>
              <span className="font-medium">{tl(roleById(r.id)!.title)}</span>
              <span className="text-right font-semibold tabular-nums sm:order-3">{kr(r.median, lang)}</span>
              <span aria-hidden className="relative h-5 max-sm:col-span-2 sm:order-2">
                {ticks.map((x) => <span key={x} className="absolute inset-y-0 w-px bg-border/70" style={{ left: `${at(x)}%` }} />)}
                <Span from={at(r.p10 ?? r.p25 ?? r.median)} to={at(r.p90 ?? r.p75 ?? r.median)} className="inset-y-1.5 bg-[color-mix(in_srgb,var(--tone)_30%,var(--panel-2))]" />
                {r.p25 !== null && r.p75 !== null && <Span from={at(r.p25)} to={at(r.p75)} className="inset-y-1 bg-[var(--tone)]" />}
                <span className="absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-full bg-text ring-2 ring-panel" style={{ left: `${at(r.median)}%` }} />
              </span>
              <Stockholm row={r} />
            </li>
          ))}
        </ul>
        <div aria-hidden className={`${grid} text-[11px] text-faint`}>
          <span className="relative h-5 max-sm:col-span-2 sm:col-start-2">
            {ticks.map((x, i) => <span key={x} className={`absolute whitespace-nowrap sm:-translate-x-1/2 ${i === 0 ? "" : i === ticks.length - 1 ? "max-sm:-translate-x-full" : "max-sm:-translate-x-1/2"} ${i % 2 ? "max-2xl:hidden" : ""}`} style={{ left: `${at(x)}%` }}>{fmtWhole(x, lang)}</span>)}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <Source name="Statistics Sweden (SCB), National Mediation Office" url="https://www.statistikdatabasen.scb.se/pxweb/en/ssd/START__AM__AM0110__AM0110A/" />
          {data.all !== null && <p className="text-xs text-muted">{t("se.allJobs", { pay: kr(data.all, lang) })}</p>}
        </div>
      </div>
    </Card>
  );
}

const Key = ({ className, children }: { className: string; children: React.ReactNode }) => <span className="flex items-center gap-1.5"><span aria-hidden className={`inline-block shrink-0 ${className}`} />{children}</span>;
const Span = ({ from, to, className }: { from: number; to: number; className: string }) => <span className={`absolute rounded-full ${className}`} style={{ left: `${from}%`, width: `${to - from}%` }} />;

function Stockholm({ row }: { row: PayRow }) {
  const { t, lang } = useT();
  if (row.meanStockholm === null || row.mean === null) return <span className="text-right text-muted sm:order-4">—</span>;
  const more = (row.meanStockholm / row.mean - 1) * 100;
  return (
    <span className="tabular-nums text-muted max-sm:col-span-2 sm:order-4 sm:text-right" title={t("se.stockholmMore")}>
      <span className="sm:hidden">{t("se.stockholmMean")}: </span>{kr(row.meanStockholm, lang)} <Change value={more}>{`${more >= 0.5 ? "+" : ""}${fmtWhole(more, lang)}%`}</Change>
    </span>
  );
}

const LOWEST = 20_000;
const HIGHEST = 120_000;

function TakeHome({ data, start = 50_000 }: { data: TaxResponse; start?: number }) {
  const { t, lang } = useT();
  const [typed, setTyped] = useState<number | null>(null);
  const gross = typed ?? start;
  const tax = monthlyTax(gross, data.lines);
  const net = tax === null ? null : gross - tax;
  return (
    <Card className="appear self-start">
      <CardHeader title={t("se.net")} info={t("se.netInfo", { table: data.table, year: data.year })} />
      <div className="space-y-4 p-3 sm:px-4">
        <label className="block text-[13px]">
          <span className="flex items-baseline justify-between gap-3"><span className="text-muted">{t("se.gross")}</span><span className="text-lg font-semibold tabular-nums">{kr(gross, lang)}</span></span>
          <input type="range" min={LOWEST} max={HIGHEST} step={500} value={gross} aria-valuetext={kr(gross, lang)} onChange={(e) => setTyped(Number(e.target.value))} className="mt-2 h-8 w-full accent-[var(--tone)]" />
        </label>
        {net !== null && tax !== null && (
          <div aria-live="polite" className="space-y-2">
            <p className="flex items-baseline justify-between gap-3"><span className="text-[13px] text-muted">{t("se.inHand")}</span><span className="text-2xl font-semibold tabular-nums">{kr(net, lang)}</span></p>
            <div aria-hidden className="flex h-4 gap-[2px]">
              <span className="rounded-l bg-[var(--tone)]" style={{ width: `${(net / gross) * 100}%` }} />
              <span className="flex-1 rounded-r bg-[color-mix(in_srgb,var(--tone)_30%,var(--panel-2))]" />
            </div>
            <p className="flex items-baseline justify-between gap-3 text-[13px]"><span className="text-muted">{t("se.tax")}</span><span className="tabular-nums">{kr(tax, lang)} · {fmtPct((tax / gross) * 100, lang, false)}</span></p>
          </div>
        )}
        <Source name="Skatteverket" url="https://www.skatteverket.se/skattetabeller" />
      </div>
    </Card>
  );
}
