"use client";

import { useMemo } from "react";
import { fmtNumber } from "@/lib/format";
import { useT } from "@/lib/settings";
import { companyVar } from "../config/companies";
import { blended } from "../domain/catalog";
import { frontier } from "../domain/progress";
import type { Board, Model } from "../domain/types";
import { Dot, fmtPrice, fmtPrices } from "./bits";
import { Plot, type Axis, type Mark } from "./Plot";

/** Ability against price. Whoever stands on the dashed line is beaten by nobody in both. */
export function PriceChart({ board, keep, height, hero }: { board: Board; keep: (m: Model) => boolean; height?: number; hero?: boolean }) {
  const { t, lang } = useT();
  const { marks, paths, x, y } = useMemo(() => {
    const list = board.models.filter((m) => m.price && m.index && m.access === "open" && keep(m));
    const edge = frontier(list, (m) => blended(m.price!), (m) => m.index!.value);
    const marks: Mark[] = [...list].sort((a, b) => Number(edge.includes(b)) - Number(edge.includes(a)) || b.index!.value - a.index!.value).map((m) => ({
      id: m.id, x: blended(m.price!), y: m.index!.value, low: m.index!.low, high: m.index!.high, color: companyVar(m.company), label: m.short, size: m.current ? 5 : 4, faint: !m.current,
      tip: (
        <>
          <p className="flex items-center gap-1.5 font-semibold"><Dot company={m.company} />{m.name}</p>
          <p className="tabular-nums">{t("bm.c.index")}: {fmtNumber(m.index!.value, 1, lang)}</p>
          <p className="text-muted">{fmtPrices(m.price, lang)}</p>
        </>
      ),
    }));
    const [prices, values] = [marks.map((m) => m.x), marks.map((m) => m.y)];
    const x: Axis = { kind: "log", domain: [Math.min(...prices) / 1.4, Math.max(...prices) * 1.7], format: (v) => fmtPrice(v, lang), name: t("bm.pricePerMillion") };
    const y: Axis = { kind: "linear", domain: [Math.min(...values) - 3, Math.max(...values) + 3], format: (v) => String(v), name: t("bm.c.index") };
    return { marks, x, y, paths: [{ id: "edge", color: "var(--faint)", dashed: true, width: 1.5, points: edge.map((m) => ({ x: blended(m.price!), y: m.index!.value })) }] };
  }, [board, keep, lang, t]);
  return <Plot hero={hero} height={height} label={t("bm.valueMap")} marks={marks} paths={paths} x={x} y={y} />;
}
