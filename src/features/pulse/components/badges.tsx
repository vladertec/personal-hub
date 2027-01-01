"use client";

import { CornerRightDown, CornerRightUp, type LucideIcon, Minus, MoveRight, TrendingDown, TrendingUp } from "lucide-react";
import { useT } from "@/lib/settings";
import type { PulseState } from "../domain/pulse";

const STATE: Record<PulseState, { Icon: LucideIcon; className: string }> = {
  improving: { Icon: TrendingUp, className: "text-up bg-up/10" },
  worsening: { Icon: TrendingDown, className: "text-down bg-down/10" },
  stable: { Icon: MoveRight, className: "text-muted bg-panel-2" },
  "turning-up": { Icon: CornerRightUp, className: "text-warn bg-warn/10" },
  "turning-down": { Icon: CornerRightDown, className: "text-warn bg-warn/10" },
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
