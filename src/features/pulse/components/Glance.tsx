"use client";

import { ChevronDown, TrendingDown, TrendingUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import { NavLink } from "@/components/NavLink";
import { toneStyle } from "@/components/tones";
import { Card, Emoji } from "@/components/ui";
import { useT } from "@/lib/settings";
import type { DictKey } from "@/shared/i18n";
import { getSector, type SectorId } from "../config/sectors";
import { WARNING_RULES } from "../config/warnings";
import { byDirection, type Direction } from "../domain/direction";
import { leadingShare, type LeadingSign } from "../domain/leading";
import type { PulseResponse } from "../domain/pulseResponse";
import { nameOf } from "../domain/text";
import { isKnown, type WarningState } from "../domain/warnings";

const ARROWS: [Direction | "unknown", string][] = [["down", "↘️"], ["up", "↗️"], ["same", "➡️"], ["unknown", "❔"]];

/** The whole world in one card: which areas go which way, and what stands behind it. */
export function Glance({ pulse }: { pulse: PulseResponse }) {
  const { t } = useT();
  const [open, setOpen] = useState<"warnings" | "leading" | null>(null);
  const toggle = (id: "warnings" | "leading") => () => setOpen(open === id ? null : id);
  const groups = byDirection(pulse.sectors);
  const known = pulse.warnings.filter(isKnown);
  const on = known.filter((w) => w.status === "on");
  const leading = leadingShare(pulse.leading);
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
      <div className="flex flex-wrap gap-x-6 border-t border-border pt-2 text-[13px]">
        <Count emoji="⚠️" label={t("glance.warnings")} n={on.length} total={known.length} open={open === "warnings"} onClick={toggle("warnings")} />
        {leading && <Count emoji="🧭" label={t("glance.leading")} n={leading.better} total={leading.total} open={open === "leading"} onClick={toggle("leading")} />}
      </div>
      {open === "warnings" && <Warnings on={on} />}
      {open === "leading" && <LeadingSigns signs={pulse.leading} />}
    </Card>
  );
}

function Count({ emoji, label, n, total, open, onClick }: { emoji: string; label: string; n: number; total: number; open: boolean; onClick: () => void }) {
  const { t } = useT();
  return (
    <button type="button" onClick={onClick} aria-expanded={open} className="group flex min-h-9 items-center text-left pointer-coarse:min-h-11">
      <span>
        <Emoji>{emoji}</Emoji><span className="text-muted group-hover:text-text">{label}:</span> <span className="font-semibold tabular-nums">{t("glance.of", { n, total })}</span>
      </span>
      <ChevronDown size={15} aria-hidden className={`ml-1 shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
    </button>
  );
}

const List = ({ children }: { children: ReactNode }) => <ul className="grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2 xl:grid-cols-3">{children}</ul>;

function Warnings({ on }: { on: WarningState[] }) {
  const { t, tl } = useT();
  if (on.length === 0) return <p className="text-[13px] text-muted">{t("glance.none")}</p>;
  return (
    <List>
      {on.map((w) => {
        const sector = getSector(w.sector)!;
        return (
          <li key={w.rule}>
            <NavLink href={sector.href} className="flex min-h-7 items-center hover:underline pointer-coarse:min-h-10">
              <Emoji>{sector.emoji}</Emoji><span>{tl(WARNING_RULES.find((r) => r.id === w.rule)?.title)}</span>
            </NavLink>
          </li>
        );
      })}
    </List>
  );
}

function LeadingSigns({ signs }: { signs: LeadingSign[] }) {
  const tr = useT();
  const known = signs.filter((s) => s.known);
  return (
    <List>
      {[...known.filter((s) => s.improving), ...known.filter((s) => !s.improving)].map((s) => (
        <li key={s.id} className="flex min-h-7 items-center gap-2">
          {s.improving ? <TrendingUp size={15} className="shrink-0 text-up" aria-label={tr.t("glance.up")} /> : <TrendingDown size={15} className="shrink-0 text-down" aria-label={tr.t("glance.down")} />}
          {nameOf(s.id, tr)}
        </li>
      ))}
    </List>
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
