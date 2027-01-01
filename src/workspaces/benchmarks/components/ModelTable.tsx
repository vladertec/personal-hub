"use client";

import { useMemo, useState } from "react";
import { Card, CardHeader } from "@/components/ui";
import { fmtDate, fmtNumber, fmtShort } from "@/lib/format";
import { useT } from "@/lib/settings";
import type { CompanyId } from "../config/companies";
import { COSTED } from "../config/scenarios";
import type { AreaScores } from "../domain/overview";
import { taskCost } from "../domain/rank";
import { available } from "../domain/recommend";
import type { Board, Model } from "../domain/types";
import { fmtPrice, fmtTimes, fmtTokens, ModelName, Sources } from "./bits";

type Column = "index" | "aa" | "software" | "agents" | "task" | "input" | "output" | "cached" | "context" | "speed" | "first";
const LOWER: Column[] = ["task", "input", "output", "cached", "first"];
const INPUTS: Record<string, string> = { image: "🖼️", pdf: "📄", audio: "🔊", video: "🎬" };

/** 1,048,576 and 1,050,000 tokens are the same size for a reader. */
export const alike = (v: number | null | undefined) => (v == null ? null : Number(v.toPrecision(3)));

/** Every model that can be chosen today with all its figures. A tap on a heading sorts. */
export function ModelTable({ board, scores, companies }: { board: Board; scores: AreaScores; companies: CompanyId[] }) {
  const { t, lang } = useT();
  const [by, setBy] = useState<Column>("index");
  const [turned, setTurned] = useState(false);
  const costs = useMemo(() => taskCost(board, COSTED, available), [board]);

  const columns: { id: Column; of: (m: Model) => number | null | undefined; text: (v: number) => string }[] = [
    { id: "index", of: (m) => m.index?.value, text: (v) => fmtNumber(v, 1, lang) },
    { id: "aa", of: (m) => m.aa?.intelligence, text: (v) => fmtShort(v, lang) },
    { id: "software", of: (m) => scores.software.find((s) => s.model.id === m.id)?.value, text: (v) => String(Math.round(v)) },
    { id: "agents", of: (m) => scores.agents.find((s) => s.model.id === m.id)?.value, text: (v) => String(Math.round(v)) },
    { id: "task", of: (m) => costs.get(m.id), text: (v) => fmtTimes(v, lang) },
    { id: "input", of: (m) => m.price?.input, text: (v) => fmtPrice(v, lang) },
    { id: "output", of: (m) => m.price?.output, text: (v) => fmtPrice(v, lang) },
    { id: "cached", of: (m) => m.price?.cached, text: (v) => fmtPrice(v, lang) },
    { id: "context", of: (m) => m.context, text: (v) => fmtTokens(v, lang) },
    { id: "speed", of: (m) => m.speed?.tokens, text: (v) => String(Math.round(v)) },
    { id: "first", of: (m) => m.speed?.first, text: (v) => fmtShort(v, lang) },
  ];
  const shown = columns.filter((c) => c.id !== "aa" || board.models.some((m) => m.current && m.aa?.intelligence != null));
  const sorter = columns.find((c) => c.id === by)!;
  const direction = (LOWER.includes(by) ? 1 : -1) * (turned ? -1 : 1);
  const rows = board.models
    .filter((m) => m.current && companies.includes(m.company))
    .sort((a, b) => {
      const [x, y] = [sorter.of(a), sorter.of(b)];
      return x == null || y == null ? Number(x == null) - Number(y == null) : direction * (x - y);
    });
  const best = new Map(shown.map((c) => {
    const values = rows.flatMap((m) => (m.access === "open" ? alike(c.of(m)) ?? [] : []));
    return [c.id, values.length > 1 ? (LOWER.includes(c.id) ? Math.min(...values) : Math.max(...values)) : null];
  }));

  return (
    <Card className="appear">
      <CardHeader title={t("bm.allCurrent")} info={<><p>{t("bm.allCurrentInfo")}</p><p>{t("bm.taskInfo")}</p><p>{t("bm.speedInfo")}</p></>} />
      <div className="space-y-3 p-3 sm:px-4">
        <div className="-mx-3 overflow-x-auto sm:-mx-4">
          <table className="w-full min-w-[56rem] text-[13px]">
            <thead className="text-xs text-muted">
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-panel py-1.5 pl-3 pr-3 text-left font-medium sm:pl-4">{t("bm.model")}</th>
                {shown.map((c) => (
                  <th key={c.id} scope="col" aria-sort={by === c.id ? (direction > 0 ? "ascending" : "descending") : undefined} className="p-0 text-right font-medium last:pr-1 sm:last:pr-2">
                    <button type="button" onClick={() => (by === c.id ? setTurned(!turned) : (setBy(c.id), setTurned(false)))} title={t(`bm.c.${c.id}.info`)} className={`inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-md px-2 transition-colors hover:text-text ${by === c.id ? "text-text" : ""}`}>
                      {t(`bm.c.${c.id}`)}{by === c.id && <span aria-hidden className="text-[9px]">{direction > 0 ? "▲" : "▼"}</span>}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id} className="border-t border-border/60">
                  <th scope="row" className="sticky left-0 z-10 bg-panel py-2 pl-3 pr-3 text-left font-medium max-sm:max-w-40 sm:pl-4">
                    <ModelName model={m} />
                    <span className="block whitespace-nowrap pl-4 text-[11px] font-normal text-muted" title={t("bm.inputs")}>{fmtDate(m.released, "D", lang)} {m.inputs.filter((i) => INPUTS[i]).map((i) => <span key={i} className="ml-1" title={i}>{INPUTS[i]}</span>)}</span>
                  </th>
                  {shown.map((c) => {
                    const v = c.of(m);
                    return <td key={c.id} className={`whitespace-nowrap px-2 py-2 text-right tabular-nums last:pr-3 sm:last:pr-4 ${v != null && alike(v) === best.get(c.id) ? "font-semibold text-up" : ""}`}>{v == null ? <span className="text-faint">N/A</span> : c.text(v)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Sources board={board} ids={["epoch", "aa", "models-dev", "openrouter", "vals"]} />
      </div>
    </Card>
  );
}
