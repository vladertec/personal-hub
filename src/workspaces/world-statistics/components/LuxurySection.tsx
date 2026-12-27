"use client";

import { ArrowUpRight } from "lucide-react";
import { useT } from "@/lib/settings";
import type { PeriodId } from "@/lib/types";
import { ChangeRanking } from "./ChangeRanking";

const WINDOWS: PeriodId[] = ["1m", "6m", "1y", "5y"];
const LINKS = [
  { label: "STOXX Europe Luxury 10", href: "https://stoxx.com/index/stxluxp/" },
  /** Five brands over five years on the publisher's own page: Google offers no open data feed. */
  { label: "Google Trends", href: `https://trends.google.com/trends/explore?date=today%205-y&q=${["Hermès", "Louis Vuitton", "Chanel", "Gucci", "Dior"].map(encodeURIComponent).join(",")}` },
];

/** Below the main chart: which of the ten companies pull it up or down. */
export function LuxurySection() {
  const { t } = useT();
  return (
    <ChangeRanking
      indicator="luxury_companies"
      title={t("lux.shares.all")}
      windows={WINDOWS}
      aside={() => (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {LINKS.map((l) => <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">{l.label}<ArrowUpRight size={12} aria-hidden /></a>)}
        </p>
      )}
    />
  );
}
