"use client";

import { useMemo } from "react";
import { Card, CardHeader } from "@/components/ui";
import { fmtNumber } from "@/lib/format";
import { useT } from "@/lib/settings";
import { companyVar } from "../config/companies";
import { bestOf, group, modelMap } from "../domain/rank";
import type { Board } from "../domain/types";
import { fmtPrice, ModelName, Sources } from "./bits";

/** The same model in several programs: what does the program itself change? */
export function Programs({ board }: { board: Board }) {
  const { t, lang } = useT();
  const { groups, from, to, at } = useMemo(() => {
    const models = modelMap(board.models);
    const list = (board.results.harness ?? []).filter((r) => r.harness && models.has(r.model));
    const values = list.map((r) => r.value);
    const [from, to] = [Math.min(...values) - 3, Math.max(...values) + 3];
    return { groups: [...group(list, (r) => r.model)].map(([id, runs]) => ({ model: models.get(id)!, runs })), from, to, at: (v: number) => (100 * (v - from)) / (to - from) };
  }, [board]);
  if (!groups.length) return null;
  return (
    <Card className="appear">
      <CardHeader title={t("bm.programs")} info={<><p>{t("bm.programsInfo")}</p><p>{t("bm.programsNote")}</p></>} />
      <div className="space-y-4 p-3 sm:px-4">
        {groups.map(({ model, runs }) => {
          const cheapest = Math.min(...runs.map((r) => r.cost ?? Infinity));
          return (
            <section key={model.id}>
              <h3 className="text-[13px] font-semibold"><ModelName model={model} /> {runs[0].effort && <span className="text-xs font-normal text-muted">{t("bm.effort", { level: runs[0].effort })}</span>}</h3>
              <ul data-chart className="mt-1">
                {runs.map((r) => (
                  <li key={r.harness} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem_4rem] items-center gap-x-3 py-1 text-[13px]">
                    <span className="truncate text-muted" title={r.harness}>{r.harness}</span>
                    <span aria-hidden className="relative h-4">
                      <span className="absolute inset-x-0 top-1/2 h-px bg-border/70" />
                      <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${at(r.value)}%`, background: companyVar(model.company) }} />
                    </span>
                    <span className="text-right font-semibold tabular-nums">{fmtNumber(r.value, 1, lang)}%</span>
                    <span className={`text-right text-xs tabular-nums ${r.cost === cheapest ? "font-semibold text-up" : "text-muted"}`}>{fmtPrice(r.cost && Number(r.cost.toFixed(2)), lang)}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <p className="flex justify-between text-[11px] text-muted"><span>{fmtNumber(from, 0, lang)}%</span><span>{t("bm.programsAxis")}</span><span>{fmtNumber(to, 0, lang)}%</span></p>
        <Sources board={board} ids={["vals"]} />
      </div>
    </Card>
  );
}

/** What written skills add to the same model in the same program. */
export function Skills({ board }: { board: Board }) {
  const { t, lang } = useT();
  const rows = useMemo(() => {
    const models = modelMap(board.models);
    const without = bestOf(board.results["skills-without"] ?? []);
    return [...bestOf(board.results.skills ?? []).values()].flatMap((r) => {
      const [m, before] = [models.get(r.model), without.get(r.model)];
      return m && before ? [{ m, before: before.value, after: r.value }] : [];
    }).sort((a, b) => b.after - b.before - (a.after - a.before));
  }, [board]);
  if (!rows.length) return null;
  const ends = rows.flatMap((r) => [r.before, r.after]);
  const [from, to] = [Math.min(...ends) - 2, Math.max(...ends) + 2];
  const at = (v: number) => (100 * (v - from)) / (to - from);
  const mean = rows.reduce((s, r) => s + r.after - r.before, 0) / rows.length;
  return (
    <Card className="appear">
      <CardHeader title={t("bm.skills")} info={t("bm.skillsInfo")} />
      <div className="space-y-3 p-3 sm:px-4">
        <p className="text-[13px] text-muted"><span className="text-2xl font-semibold tabular-nums text-text">+{fmtNumber(mean, 1, lang)}</span> {t("bm.skillsMean")}</p>
        <ul data-chart>
          {rows.map(({ m, before, after }) => (
            <li key={m.id} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3.5rem] items-center gap-x-3 py-1 text-[13px]" title={`${m.name}: ${fmtNumber(before, 1, lang)}% → ${fmtNumber(after, 1, lang)}%`}>
              <ModelName model={m} />
              <span aria-hidden className="relative h-4">
                <span className="absolute inset-x-0 top-1/2 h-px bg-border/70" />
                <span className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full opacity-50" style={{ left: `${Math.min(at(before), at(after))}%`, width: `${Math.abs(at(after) - at(before))}%`, background: companyVar(m.company) }} />
                <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-panel" style={{ left: `${at(before)}%`, borderColor: companyVar(m.company) }} />
                <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${at(after)}%`, background: companyVar(m.company) }} />
              </span>
              <span className="text-right font-semibold tabular-nums">{after >= before ? "+" : "−"}{fmtNumber(Math.abs(after - before), 1, lang)}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">○ {t("bm.skillsWithout")} · ● {t("bm.skillsWith")}</p>
        <Sources board={board} ids={["vals"]} />
      </div>
    </Card>
  );
}
