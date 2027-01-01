"use client";

import { InfoTip } from "@/components/InfoTip";
import { Emoji, Skeleton } from "@/components/ui";
import { useT } from "@/lib/settings";
import type { Sector } from "../config/sectors";
import { WARNING_RULES } from "../config/warnings";
import { levelText, nameOf, scoreText } from "../domain/text";
import { StateBadge } from "./badges";
import { usePulse } from "./usePulse";

/** The same verdict in one line, for the header of a sector's own page. */
export function SectorPulse({ sector }: { sector: Sector }) {
  const tr = useT();
  const { data } = usePulse();
  const view = data?.sectors.find((s) => s.id === sector.id);
  if (!view) return <Skeleton className="h-6 w-[21rem] max-w-full rounded-full pointer-coarse:h-9" />;
  const on = data!.warnings.filter((w) => w.sector === sector.id && w.status === "on").map((w) => tr.tl(WARNING_RULES.find((r) => r.id === w.rule)?.title));
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm">
      {view.score !== null && <span className="font-medium">{levelText(sector, view.score, tr)} <span className="font-normal tabular-nums text-muted max-sm:hidden">{view.score}/100</span></span>}
      <InfoTip><p>{scoreText(sector, view, tr)}</p>{on.map((text) => <p key={text}><Emoji>⚠️</Emoji>{text}</p>)}<p className="text-muted">{tr.t("pulse.basedOn", { list: [...new Set(sector.members.map((m) => nameOf(m.series, tr)))].join(", ") })}</p></InfoTip>
      <StateBadge state={view.state} />
    </div>
  );
}
