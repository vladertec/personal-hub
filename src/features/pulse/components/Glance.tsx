"use client";

import { NavLink } from "@/components/NavLink";
import { toneStyle } from "@/components/tones";
import { Card, Emoji } from "@/components/ui";
import { useT } from "@/lib/settings";
import type { DictKey } from "@/shared/i18n";
import { getSector, type SectorId } from "../config/sectors";
import { byDirection, type Direction } from "../domain/direction";
import type { PulseResponse } from "../domain/pulseResponse";

const ARROWS: [Direction | "unknown", string][] = [["down", "↘️"], ["up", "↗️"], ["same", "➡️"], ["unknown", "❔"]];

/** The whole world in one card: which areas go which way. */
export function Glance({ pulse }: { pulse: PulseResponse }) {
  const { t } = useT();
  const groups = byDirection(pulse.sectors);
  return (
    <Card className="space-y-3 p-3 sm:p-4">
      <h2 className="text-base font-semibold">{t("glance.title")}</h2>
      <dl className="space-y-2">
        {ARROWS.filter(([d]) => groups[d].length > 0).map(([d, arrow]) => (
          <div key={d} className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
            <dt className="text-[13px] text-muted"><Emoji>{arrow}</Emoji>{t(`glance.${d}` as DictKey)}</dt>
            <dd className="flex flex-wrap gap-1.5">{groups[d].map((id) => <AreaChip key={id} id={id} />)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function AreaChip({ id }: { id: SectorId }) {
  const { tl } = useT();
  const sector = getSector(id)!;
  return (
    <NavLink href={sector.href} style={toneStyle(sector.tone)} className="tile inline-flex min-h-8 items-center rounded-full px-3 text-[13px] font-medium hover:underline pointer-coarse:min-h-10">
      <Emoji>{sector.emoji}</Emoji><span className="text-text">{tl(sector.title)}</span>
    </NavLink>
  );
}
