"use client";

import { useMemo } from "react";
import { fmtNumber } from "@/lib/format";
import { useT } from "@/lib/settings";
import type { Benchmark } from "../config/benchmarks";
import { SOLID } from "../domain/overview";
import { share, standings, type Score, type Standing } from "../domain/rank";
import type { Board, Model } from "../domain/types";
import { fmtResult, ModelName } from "./bits";

/** Cells within a few points of the best are dark, a tenth behind is already clearly lighter. */
const depth = (part: number) => Math.round(8 + 50 * Math.max(0, (part - 40) / 60) ** 1.6);

/** Models against tests. The colour is the share of the best result, the number is the result itself. */
export function Heatmap({ board, tests, keep, scores, picked, onPick }: { board: Board; tests: Benchmark[]; keep: (m: Model) => boolean; scores: Score[]; picked: string; onPick: (id: string) => void }) {
  const { t, tl, lang } = useT();
  const { columns, models } = useMemo(() => {
    const columns = tests.map((b) => {
      const list = standings(board, b.id, keep);
      return { b, best: list[0]?.value ?? 0, of: new Map<string, Standing>(list.map((r) => [r.model, r])) };
    }).filter((c) => c.of.size > 0);
    // A score from few tests is a guess, so it stands below the solid ones.
    const place = new Map([...scores].sort((a, b) => Number(b.coverage >= SOLID) - Number(a.coverage >= SOLID) || b.value - a.value).map((s, i) => [s.model.id, i]));
    const models = board.models.filter((m) => keep(m) && columns.some((c) => c.of.has(m.id))).sort((a, b) => (place.get(a.id) ?? 99) - (place.get(b.id) ?? 99));
    return { columns, models };
  }, [board, tests, keep, scores]);
  const total = new Map(scores.map((s) => [s.model.id, s]));

  return (
    <div className="-mx-3 overflow-x-auto sm:-mx-4">
      <table data-chart className="w-full border-separate border-spacing-0.5 text-[13px]" style={{ minWidth: `${11 + 5 * (columns.length + 1)}rem` }}>
        <thead className="text-[11px] leading-tight text-muted">
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-44 bg-panel pb-1.5 pl-3 pr-2 text-left align-bottom font-medium sm:pl-4">{t("bm.model")}</th>
            {scores.length > 0 && <th scope="col" className="w-14 px-1 pb-1.5 align-bottom font-semibold text-text" title={t("bm.scoreInfo")}>{t("bm.score")}</th>}
            {columns.map(({ b }) => (
              <th key={b.id} scope="col" className="p-0 align-bottom font-medium">
                <button type="button" aria-pressed={picked === b.id} title={tl(b.what)} onClick={() => onPick(b.id)} className={`flex min-h-10 w-full items-end justify-center rounded-md px-1 pb-1.5 text-center transition-colors [overflow-wrap:anywhere] hover:text-text ${picked === b.id ? "bg-panel-2 font-semibold text-text" : ""}`}>{b.name}</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {models.map((m) => {
            const score = total.get(m.id);
            return (
              <tr key={m.id}>
                <th scope="row" className="sticky left-0 z-10 max-w-44 bg-panel py-1 pl-3 pr-2 text-left font-medium sm:pl-4"><ModelName model={m} /></th>
                {scores.length > 0 && <td className={`text-center font-semibold tabular-nums ${score && score.coverage < SOLID ? "text-muted" : ""}`} title={score ? t("bm.testsCount", { n: score.tests.length }) : undefined}>{score ? `${score.coverage < SOLID ? "≈" : ""}${Math.round(score.value)}` : "—"}</td>}
                {columns.map(({ b, best, of }) => {
                  const r = of.get(m.id);
                  if (!r) return <td key={b.id} className="rounded text-center text-faint" title={t("bm.naInfo")}>–</td>;
                  const part = share(b, r.value, best) ?? (best > 0 ? (100 * r.value) / best : 0);
                  return (
                    <td
                      key={b.id}
                      title={[`${m.name}: ${b.name}`, fmtResult(b.unit, r.value, lang, t), t("bm.ofBest", { n: fmtNumber(part, 0, lang).replace(/[.,]0$/, "") })].join("\n")}
                      className="h-8 rounded text-center tabular-nums"
                      style={{ background: `color-mix(in srgb, var(--tone) ${depth(part)}%, var(--panel))` }}
                    >
                      <span className={r.value === best ? "font-semibold" : ""}>{b.unit === "pct" ? fmtNumber(r.value, r.value < 10 ? 1 : 0, lang).replace(/[.,]0$/, "") : fmtResult(b.unit, r.value, lang, t)}</span>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
