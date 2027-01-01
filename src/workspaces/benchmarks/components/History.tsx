"use client";

import { useMemo } from "react";
import { fmtDate, fmtNumber, fmtTick } from "@/lib/format";
import { timeTicks } from "@/components/charts/timeTicks";
import { useT } from "@/lib/settings";
import { COMPANIES, companyVar, type CompanyId } from "../config/companies";
import type { Unit } from "../config/benchmarks";
import { recordLine, type Point } from "../domain/progress";
import type { Board } from "../domain/types";
import { Dot, fmtPrices, fmtResult } from "./bits";
import { Plot, type Axis, type Mark, type Path } from "./Plot";

const DAY = 86_400_000;
const ms = (iso: string) => Date.parse(iso);

export const timeAxis = (from: number, to: number, lang: Parameters<typeof fmtTick>[2]): Axis => ({ kind: "time", domain: [from, to], format: (v) => fmtTick(v, false, lang), ticks: (a, b, count) => timeTicks(a, b, count, false, 28 * DAY) });

/** Every model on one scale, by release day. The lines are the best result of each company so far. */
export function History({ board, points, companies, days, unit, label }: { board: Board; points: Point[]; companies: CompanyId[]; days: number; unit?: Unit; label: string }) {
  const { t, lang } = useT();
  const { marks, paths, x, y } = useMemo(() => {
    const text = (v: number) => (unit ? fmtResult(unit, v, lang, t) : fmtNumber(v, 1, lang));
    const models = new Map(board.models.map((m) => [m.id, m]));
    const own = points.filter((p) => companies.includes(p.company));
    const to = ms(board.fetchedAt);
    const first = Math.max(to - days * DAY, Math.min(...own.map((p) => ms(p.date))) - 10 * DAY);
    const shown = own.filter((p) => ms(p.date) >= first);
    const lines = COMPANIES.filter((c) => companies.includes(c.id)).map((c) => ({ id: c.id, records: recordLine(own.filter((p) => p.company === c.id && !p.limited)) }));
    const records = new Set(lines.flatMap((l) => l.records.map((r) => r.model)));
    const rank = (id: string) => (models.get(id)?.current ? 0 : records.has(id) ? 1 : 2);
    const marks: Mark[] = [...shown]
      // What everybody can use gets its name first, so the leader always has one.
      .sort((a, b) => rank(a.model) - rank(b.model) || Number(a.limited ?? false) - Number(b.limited ?? false) || b.value - a.value)
      .map((p) => {
        const m = models.get(p.model);
        const level = rank(p.model);
        return {
          id: p.model, x: ms(p.date), y: p.value, low: p.low, high: p.high,
          color: companyVar(p.company), hollow: p.limited, faint: level === 2, size: level === 0 ? 5 : 4,
          label: level < 2 ? m?.short ?? p.name : undefined,
          tip: (
            <>
              <p className="flex items-center gap-1.5 font-semibold"><Dot company={p.company} />{p.name}</p>
              <p><span className="font-semibold tabular-nums">{text(p.value)}</span>{p.low != null && p.high != null && <span className="text-muted"> ({text(p.low)} – {text(p.high)})</span>}</p>
              <p className="text-muted">{fmtDate(p.date, "D", lang)}{m?.price && ` · ${fmtPrices(m.price, lang)}`}</p>
              {p.limited && <p className="text-muted">🔒 {t("bm.limitedInfo")}</p>}
            </>
          ),
        };
      });
    const paths: Path[] = lines.flatMap((l) => {
      const before = l.records.filter((r) => ms(r.date) < first).at(-1);
      const inside = l.records.filter((r) => ms(r.date) >= first).map((r) => ({ x: ms(r.date), y: r.value }));
      const points = [...(before ? [{ x: first, y: before.value }] : []), ...inside];
      return points.length ? [{ id: l.id, color: companyVar(l.id), step: true, points: [...points, { x: to, y: points.at(-1)!.y }] }] : [];
    });
    const values = [...marks.map((m) => m.y), ...paths.flatMap((p) => p.points.map((q) => q.y))];
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const room = Math.max(2, (high - low) * 0.07);
    return { marks, paths, x: timeAxis(first, to + (to - first) * 0.015, lang), y: { kind: "linear", domain: [unit && unit !== "elo" ? Math.max(low < 0 ? -Infinity : 0, low - room) : low - room, high + room], format: (v: number) => (unit === "pct" ? `${v}%` : unit ? fmtResult(unit, v, lang, t) : String(v)) } satisfies Axis };
  }, [board, points, companies, days, unit, lang, t]);
  return <Plot hero label={label} marks={marks} paths={paths} x={x} y={y} />;
}
