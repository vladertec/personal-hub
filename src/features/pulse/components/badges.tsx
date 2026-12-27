"use client";

import { CornerRightDown, CornerRightUp, type LucideIcon, Minus, MoveRight, TrendingDown, TrendingUp, TriangleAlert } from "lucide-react";
import { useT } from "@/lib/settings";
import type { PulseState } from "../domain/pulse";

const STATE: Record<PulseState, { Icon: LucideIcon; className: string }> = {
  improving: { Icon: TrendingUp, className: "text-up bg-up/12" },
  worsening: { Icon: TrendingDown, className: "text-down bg-down/12" },
  stable: { Icon: MoveRight, className: "text-muted bg-panel-2" },
  "turning-up": { Icon: CornerRightUp, className: "text-warn bg-warn/12" },
  "turning-down": { Icon: CornerRightDown, className: "text-warn bg-warn/12" },
  unknown: { Icon: Minus, className: "text-faint bg-panel-2" },
};

/** Direction as an arrow, a colour and a word, so none of them carries it alone. */
export function StateBadge({ state }: { state: PulseState }) {
  const { t } = useT();
  const { Icon, className } = STATE[state];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
      <Icon size={13} strokeWidth={2.2} className="shrink-0" aria-hidden />
      {t(`pulse.state.${state}`)}
    </span>
  );
}

export function WarningChip({ count }: { count: number }) {
  const { t } = useT();
  if (count === 0) return null;
  return (
    <span title={t("pulse.warnings", { n: count })} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-warn/12 px-2 py-0.5 text-xs font-medium tabular-nums text-warn">
      <TriangleAlert size={12} strokeWidth={2.2} aria-hidden />
      <span className="sr-only">{t("pulse.warnings", { n: count })}</span>
      <span aria-hidden>{count}</span>
    </span>
  );
}
