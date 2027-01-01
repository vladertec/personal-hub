"use client";

import { Minus, MoveRight, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { Card } from "@/components/ui";
import { useT } from "@/lib/settings";
import { getSector } from "../config/sectors";
import { byDirection, type Direction } from "../domain/direction";
import type { PulseResponse } from "../domain/pulseResponse";

const WAYS: { id: Direction | "unknown"; Icon: LucideIcon; ink: string; tile: string }[] = [
  { id: "down", Icon: TrendingDown, ink: "text-down", tile: "bg-down/15 hover:bg-down/25" },
  { id: "up", Icon: TrendingUp, ink: "text-up", tile: "bg-up/15 hover:bg-up/25" },
  { id: "same", Icon: MoveRight, ink: "text-muted", tile: "bg-panel-2 hover:bg-border" },
  { id: "unknown", Icon: Minus, ink: "text-faint", tile: "bg-panel-2 hover:bg-border" },
];

/** The whole world in one card: which areas go which way. Two rows of tiles on a phone, one on wider screens, whatever the news. */
export function Glance({ pulse }: { pulse: PulseResponse }) {
  const { t, tl } = useT();
  const groups = byDirection(pulse.sectors);
  const shown = WAYS.filter(({ id }) => groups[id].length > 0);
  return (
    <Card className="@container p-3 max-[22.4375rem]:p-2 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 sm:mb-3">
        {/* On a phone the name of the page stands right above. */}
        <h2 className="text-base font-semibold max-sm:sr-only">{t("glance.title")}</h2>
        <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-[clamp(10px,3.5cqi,13px)] max-[22.4375rem]:gap-x-2 font-medium leading-4">
          {shown.map(({ id, Icon, ink }) => <li key={id} className={`flex items-center gap-1 ${ink}`}><Icon size={14} strokeWidth={2.2} aria-hidden />{t(`glance.${id}`)}</li>)}
        </ul>
      </div>
      <ul className="grid grid-cols-5 gap-1 max-[22.4375rem]:gap-0.5 @2xl:grid-cols-10 @4xl:gap-1.5">
        {shown.flatMap(({ id: way, Icon, ink, tile }) => groups[way].map((id) => {
          const sector = getSector(id)!;
          return (
            <li key={id}>
              <NavLink href={sector.href} title={tl(sector.title)} className={`relative flex h-13 flex-col items-center justify-center gap-0.5 rounded-xl py-0 transition-colors duration-150 @2xl:h-15 ${tile}`}>
                <span aria-hidden className="text-lg leading-6">{sector.emoji}</span>
                <span className="whitespace-nowrap text-[clamp(10px,3.4cqi,13px)] font-medium leading-4 tracking-tight text-text max-[22.4375rem]:tracking-tighter @2xl:text-xs @4xl:text-[13px]">{tl(sector.short)}</span>
                <span className="sr-only">{t(`glance.${way}`)}</span>
                <Icon size={12} strokeWidth={2.4} aria-hidden className={`absolute right-1 top-1 ${ink}`} />
              </NavLink>
            </li>
          );
        }))}
      </ul>
    </Card>
  );
}
